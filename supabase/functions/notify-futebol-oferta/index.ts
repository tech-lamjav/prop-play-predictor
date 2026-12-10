// ============================================================================
// notify-futebol-oferta — a oferta depois que o teste do futebol acaba
// ============================================================================
// Uma DM, uma vez, para quem tem Telegram vinculado, teve o teste do futebol
// encerrado há pelo menos 24 horas e não assinou. Item 12 do MAPA_MENSAGENS_BOT.
//
// DOIS MODOS, e o padrão é o que não manda nada:
//
//   ?mode=report → NÃO escreve e NÃO envia. Diz quantos receberiam e quem, por
//                  id. É o que se roda antes de ligar qualquer coisa.
//   ?mode=send   → reserva, manda, registra.
//
// A RESERVA VEM ANTES DO ENVIO, e o que acontece com ela na falha depende do
// que a falha PROVA:
//
//   · timeout e 5xx não provam nada — ninguém sabe se o Telegram entregou. A
//     reserva FICA, o erro é gravado na linha, e devolver a vaga é decisão
//     humana, com `release_futebol_oferta_pos_teste`. Soltar ali transformaria
//     dúvida em segundo envio, o pior desfecho de uma mensagem de venda;
//   · 403 prova que NÃO entregou: o Telegram recusou. A reserva volta, porque
//     esta oferta é uma por pessoa para sempre e quem bloqueou hoje pode
//     desbloquear amanhã. Não há risco de repetição: a marca de bloqueado passa
//     a pular essa pessoa nas próximas rodadas.
//
// A janela de silêncio é a mesma do resto do bot: 09h–22h59, e desde a #630
// no relógio DE CADA PESSOA (./mensagem.ts). O teste dura 48 horas e pode
// vencer de madrugada; sem esta guarda, a oferta sairia às 3. Quem está fora
// da janela nesta rodada fica para a próxima, sem gastar a reserva.
//
// #630: o texto sai no idioma da pessoa e o link abre a página de assinatura
// nesse idioma. A oferta não cita preço em nenhum dos dois: o preço é o da
// página, na moeda em que a pessoa é cobrada.
//
// O botão passa pelo redirecionador `go`, como todas as DMs: é ele que registra
// o clique e fecha o funil enviado → clicou, que o mapa exige. O destino é
// `assinar` (/futebol/assinar, o checkout) e NÃO a landing de aquisição, que
// oferece começar de graça para quem já testou.
//
// Proteção: header `x-cron-secret` == env CRON_SECRET, o mesmo padrão dos
// outros crons. Segredos: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// TELEGRAM_BOT_TOKEN, CRON_SECRET.
// ============================================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { generateTraceId, trackEvent } from "../shared/posthog.ts";
import { trackedUrl } from "../shared/links.ts";
import { carregarBloqueados, enviarDm } from "../shared/telegram.ts";
import {
  CONTEXTO_PADRAO,
  type ContextoDaPessoa,
  carregarContextos,
} from "../shared/contexto-da-pessoa.ts";
import { dentroDaJanela, textoDaOferta } from "./mensagem.ts";

// O token do bot passou a ser lido dentro de `shared/telegram.ts`, que é quem
// fala com a API agora. A variável de ambiente continua a mesma.
const TABELA = "futebol_oferta_pos_teste_notifications";

/** A campanha, para separar este clique do daily no `notification_clicks`. */
const CAMPANHA = "oferta_pos_teste";

/** Teto por rodada: um disparo grande demais é sintoma, não sucesso. */
const MAX_POR_RODADA = 200;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function enviar(
  supabase: any,
  userId: string,
  chatId: string,
  texto: string,
  url: string,
  rotulo: string,
): Promise<{ desfecho: "enviada" | "bloqueada"; erro?: string }> {
  const r = await enviarDm(supabase, userId, {
    chat_id: chatId,
    text: texto,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [[{ text: rotulo, url }]],
    },
  });
  if (r.desfecho === "falhou") throw new Error(r.erro);
  return { desfecho: r.desfecho, erro: r.erro };
}

type Alvo = {
  user_id: string;
  chat_id: string;
  user_name: string | null;
  trial_ends_at: string;
};

serve(async (req) => {
  const cronSecret = Deno.env.get("CRON_SECRET") || "";
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return json({ error: "Unauthorized" }, 401);
  }

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") || "report";

  // Os dois recortes têm padrão no banco. Ficam aqui para dar para alargar a
  // coorte em lote, sem migration, quando o primeiro envio provar que funciona
  // — e por isso são validados: `horas` negativo incluiria teste ainda
  // correndo, e uma data podre viraria uma régua silenciosamente vazia.
  const desdeParam = url.searchParams.get("desde");
  const horasParam = url.searchParams.get("horas");

  if (desdeParam && Number.isNaN(Date.parse(desdeParam))) {
    return json({ error: `desde não é uma data: ${desdeParam}` }, 400);
  }
  const horas = horasParam == null ? null : Number(horasParam);
  if (horas != null && (!Number.isFinite(horas) || horas < 1)) {
    return json({ error: `horas tem de ser um número >= 1: ${horasParam}` }, 400);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") || "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
  );

  const { data, error } = await supabase.rpc(
    "get_futebol_oferta_pos_teste_targets",
    {
      ...(desdeParam ? { p_desde: desdeParam } : {}),
      ...(horas != null ? { p_horas: horas } : {}),
    },
  );
  if (error) return json({ error: error.message }, 500);

  const alvos = (data || []) as Alvo[];
  // O relógio e o idioma de cada um (#630), numa consulta só.
  const agora = new Date();
  const contextos = await carregarContextos(supabase, alvos.map((a) => a.user_id));
  const contextoDe = (userId: string): ContextoDaPessoa => contextos.get(userId) ?? CONTEXTO_PADRAO;
  const naJanela = alvos.filter((a) => dentroDaJanela(agora, contextoDe(a.user_id).fuso));
  const foraDaJanela = alvos.length - naJanela.length;
  const porGrupo: Record<string, number> = {};
  for (const a of naJanela) {
    const c = contextoDe(a.user_id);
    const g = `${c.idioma}|${c.fuso}`;
    porGrupo[g] = (porGrupo[g] ?? 0) + 1;
  }

  if (mode === "report") {
    // Sem nome e sem chat id: para conferir a régua bastam quantos e quais ids.
    return json({
      mode,
      elegiveis: alvos.length,
      // Só quem está dentro da janela do PRÓPRIO relógio entra nesta rodada.
      dentro_da_janela: naJanela.length,
      fora_da_janela: foraDaJanela,
      nesta_rodada: Math.min(naJanela.length, MAX_POR_RODADA),
      ficariam_para_a_proxima: Math.max(0, naJanela.length - MAX_POR_RODADA) + foraDaJanela,
      por_grupo: porGrupo,
      amostra: alvos.slice(0, 10).map((a) => ({
        user_id: a.user_id,
        trial_ends_at: a.trial_ends_at,
      })),
    });
  }

  if (mode !== "send") return json({ error: `modo desconhecido: ${mode}` }, 400);

  if (naJanela.length === 0) {
    return json({
      mode,
      enviados: 0,
      motivo: alvos.length === 0 ? "ninguém elegível" : "todos fora da janela de silêncio do próprio relógio",
      fora_da_janela: foraDaJanela,
    });
  }

  const traceId = generateTraceId();

  // Quem bloqueou o bot sai ANTES da reserva, com uma consulta só para a rodada.
  // A ordem importa: a reserva não é desfeita, então reservar para depois
  // descobrir o 403 queimaria a única oferta que essa pessoa tem — e ela pode
  // desbloquear amanhã. Foi neste envio que o problema apareceu (#466).
  const bloqueadosSet = await carregarBloqueados(supabase);

  // O corte vem DEPOIS de tirar os bloqueados, e não antes. Pulando dentro do
  // laço, quem bloqueou consumia vaga do teto da rodada e ainda inflava
  // `elegiveis` e `ficaram_para_a_proxima` — número sujo numa mudança que existe
  // para limpar número.
  const alcancaveis = naJanela.filter((a) => !bloqueadosSet.has(a.user_id));
  const bloqueados = naJanela.length - alcancaveis.length;

  let enviados = 0;
  let pulados = 0;
  let falhas = 0;
  /** Quem bloqueou ENTRE a lista e o envio: só descobre no 403. */
  let bloqueadosNoEnvio = 0;

  for (const alvo of alcancaveis.slice(0, MAX_POR_RODADA)) {
    const { data: reservou, error: erroReserva } = await supabase.rpc(
      "claim_futebol_oferta_pos_teste",
      { p_user_id: alvo.user_id },
    );
    if (erroReserva || reservou !== true) {
      pulados++;
      continue;
    }

    const contexto = contextoDe(alvo.user_id);
    try {
      const botao = await trackedUrl(alvo.user_id, "assinar", CAMPANHA, undefined, contexto.idioma);
      const { texto, botao: rotulo } = textoDaOferta(alvo.user_name, contexto);
      const r = await enviar(
        supabase,
        alvo.user_id,
        alvo.chat_id,
        texto,
        botao,
        rotulo,
      );
      // Bloqueou entre a lista e o envio: a RESERVA VOLTA, e só neste caso.
      //
      // 403 é a única falha que PROVA que não entregou — o Telegram recusou.
      // Sem entrega, a oferta desta pessoa não foi gastada, e ela é uma por
      // pessoa para sempre: manter a reserva queimaria a única chance de quem
      // pode desbloquear amanhã. E não há risco de mandar duas vezes, porque a
      // marca de bloqueado passa a pular essa pessoa nas próximas rodadas.
      //
      // O timeout do `catch` abaixo é o oposto: ele não prova nada, então lá a
      // reserva fica.
      if (r.desfecho === "bloqueada") {
        bloqueadosNoEnvio++;
        const { error: erroSolta } = await supabase.rpc(
          "release_futebol_oferta_pos_teste",
          { p_user_id: alvo.user_id },
        );
        // A linha é APAGADA pela devolução, então o motivo não fica gravado em
        // lugar nenhum da tabela: ele só sobrevive aqui e no evento que o
        // remetente dispara. Registrar é o que impede este caso de virar um
        // sumiço sem explicação.
        //
        // E se a devolução falhar, a pessoa fica reservada sem nunca ter
        // recebido — perde a única oferta dela, em silêncio. Por isso o erro é
        // olhado, e não engolido.
        if (erroSolta) {
          console.error(`não devolvi a vaga de ${alvo.user_id}:`, erroSolta);
        } else {
          console.log(
            `vaga devolvida, bloqueado: ${alvo.user_id} — ${r.erro ?? "telegram 403"}`,
          );
        }
        continue;
      }
      await supabase.from(TABELA).update({ enviada_em: new Date().toISOString() })
        .eq("user_id", alvo.user_id);
      enviados++;
      await trackEvent(
        "futebol_oferta_pos_teste_enviada",
        {
          channel: "telegram",
          trial_ends_at: alvo.trial_ends_at,
          idioma: contexto.idioma,
          fuso: contexto.fuso,
        },
        alvo.user_id,
        traceId,
      ).catch(() => {});
    } catch (e) {
      // A reserva FICA. Registrar o erro é o que permite alguém olhar depois e
      // decidir, em vez de a régua decidir sozinha mandar de novo.
      falhas++;
      const motivo = e instanceof Error ? e.message : String(e);
      await supabase.from(TABELA).update({ erro: motivo.slice(0, 500) })
        .eq("user_id", alvo.user_id);
      console.error(`falha ao enviar para ${alvo.user_id}:`, motivo);
    }
  }

  return json({
    mode,
    elegiveis: alvos.length,
    alcancaveis: alcancaveis.length,
    enviados,
    pulados,
    falhas,
    bloqueados,
    bloqueados_no_envio: bloqueadosNoEnvio,
    ficaram_para_a_proxima: Math.max(0, alcancaveis.length - MAX_POR_RODADA) + foraDaJanela,
    fora_da_janela: foraDaJanela,
    na_janela_por_grupo: porGrupo,
  });
});
