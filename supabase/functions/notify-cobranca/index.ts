// ============================================================================
// notify-cobranca — os avisos de cobrança do teste com cartão (#578, #579)
// ============================================================================
// Dois avisos no Telegram, decididos em 05/12/2026:
//
//   · `amanha` — 24h antes da primeira cobrança do teste: valor, dia e como
//     cancelar. A lista sai do banco; a palavra final é do Stripe, lido no
//     instante do envio, porque a pessoa pode ter cancelado há um minuto;
//   · `falhou` — a cobrança não passou. O webhook só ENFILEIRA na tabela
//     `aviso_de_cobranca`; quem manda é esta função, dentro da janela.
//
// DOIS MODOS, e o padrão é o que não manda nada:
//
//   ?mode=report → NÃO escreve e NÃO envia. Diz quantos receberiam.
//   ?mode=send   → reserva, confere no Stripe, manda, registra.
//
// Avisos de SERVIÇO: não respeitam `/ofertas` nem o silêncio geral. Só o
// bloqueio do bot impede, porque ali o Telegram recusa de qualquer jeito.
//
// A janela de silêncio é a do resto do bot: 09h–22h59 de Brasília.
//
// A reserva vem ANTES do envio, como na oferta pós-teste (150): no timeout
// ninguém sabe se entregou, a reserva FICA com o erro gravado, e devolver é
// decisão humana. Dois avisos de cobrança iguais assustam mais que nenhum.
//
// Proteção: header `x-cron-secret` == env CRON_SECRET. Segredos:
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN, CRON_SECRET,
// STRIPE_SECRET_KEY.
// ============================================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@14.21.0";
import { generateTraceId, trackEvent } from "../shared/posthog.ts";
import { trackedUrl } from "../shared/links.ts";
import { carregarBloqueados, enviarDm } from "../shared/telegram.ts";
import {
  type Aviso,
  cobrancaDoTesteAindaVem,
  diaEmTexto,
  idiomaDaMoeda,
  mensagemDoAviso,
  rotuloDoBotao,
  type TipoDeAviso,
  valorDaAssinatura,
  valorEmTexto,
} from "../shared/aviso-de-cobranca.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

const TABELA = "aviso_de_cobranca";
const CAMPANHA = "aviso_de_cobranca";

/** Genéricas só entre 09:00 e 22:59 BRT, igual ao resto do bot. */
const QUIET_START = 9;
const QUIET_END = 23;

/** Teto por rodada: um disparo grande demais é sintoma, não sucesso. */
const MAX_POR_RODADA = 200;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A hora de Brasília, pelo fuso nomeado (ver notify-futebol-oferta). */
function horaBrt(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  ) % 24;
}

type AlvoAmanha = {
  user_id: string;
  chat_id: string;
  user_name: string | null;
  subscription_id: string;
  cobranca_em: string;
};

type Pendente = {
  chave: string;
  user_id: string;
  tipo: TipoDeAviso;
  contexto: { moeda?: string; valor?: number } | null;
};

serve(async (req) => {
  const cronSecret = Deno.env.get("CRON_SECRET") || "";
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return json({ error: "Unauthorized" }, 401);
  }

  const mode = new URL(req.url).searchParams.get("mode") || "report";
  // deno-lint-ignore no-explicit-any
  const supabase: any = createClient(
    Deno.env.get("SUPABASE_URL") || "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
  );

  const { data: amanhaData, error: erroAmanha } = await supabase.rpc("get_aviso_cobranca_amanha_targets", {});
  if (erroAmanha) return json({ error: erroAmanha.message }, 500);
  const amanha = (amanhaData || []) as AlvoAmanha[];

  const { data: pendData, error: erroPend } = await supabase
    .from(TABELA)
    .select("chave, user_id, tipo, contexto")
    .eq("tipo", "falhou")
    .is("enviada_em", null)
    .is("erro", null)
    .order("criada_em")
    .limit(MAX_POR_RODADA);
  if (erroPend) return json({ error: erroPend.message }, 500);
  const falhas = (pendData || []) as Pendente[];

  const hora = horaBrt();
  const naJanela = hora >= QUIET_START && hora < QUIET_END;

  if (mode === "report") {
    return json({
      mode,
      amanha: amanha.length,
      falhou_na_fila: falhas.length,
      dentro_da_janela: naJanela,
      hora_brt: hora,
      amostra_amanha: amanha.slice(0, 10).map((a) => ({ user_id: a.user_id, cobranca_em: a.cobranca_em })),
      amostra_falhou: falhas.slice(0, 10).map((f) => ({ user_id: f.user_id, chave: f.chave })),
    });
  }

  if (mode !== "send") return json({ error: `modo desconhecido: ${mode}` }, 400);
  if (!naJanela) return json({ mode, enviados: 0, motivo: "fora da janela de silêncio", hora_brt: hora });

  const traceId = generateTraceId();
  const bloqueados = await carregarBloqueados(supabase);
  const placar = { enviados: 0, pulados: 0, falhas: 0, bloqueados: 0, nao_se_aplica: 0 };

  /** Manda e registra. A reserva já existe quando chega aqui. */
  const mandar = async (chave: string, userId: string, chatId: string, aviso: Aviso) => {
    try {
      const url = await trackedUrl(userId, "assinatura", CAMPANHA);
      const r = await enviarDm(supabase, userId, {
        chat_id: chatId,
        text: mensagemDoAviso(aviso),
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: [[{ text: rotuloDoBotao(aviso.tipo, aviso.idioma), url }]] },
      });
      if (r.desfecho === "falhou") throw new Error(r.erro);
      if (r.desfecho === "bloqueada") {
        // Recusado pelo Telegram: não entregou. Grava o motivo e não tenta de
        // novo — a marca de bloqueado já tira a pessoa das próximas rodadas.
        placar.bloqueados++;
        await supabase.from(TABELA).update({ erro: (r.erro ?? "telegram 403").slice(0, 500) }).eq("chave", chave);
        return;
      }
      await supabase.from(TABELA).update({ enviada_em: new Date().toISOString() }).eq("chave", chave);
      placar.enviados++;
      await trackEvent(`aviso_de_cobranca_${aviso.tipo}_enviado`, { channel: "telegram" }, userId, traceId)
        .catch(() => {});
    } catch (e) {
      // A reserva FICA, com o erro: dúvida não vira segundo aviso.
      placar.falhas++;
      const motivo = e instanceof Error ? e.message : String(e);
      await supabase.from(TABELA).update({ erro: motivo.slice(0, 500) }).eq("chave", chave);
      console.error(`falha no aviso ${chave}:`, motivo);
    }
  };

  // ── 24h antes ──────────────────────────────────────────────────────────────
  for (const alvo of amanha.slice(0, MAX_POR_RODADA)) {
    if (bloqueados.has(alvo.user_id)) {
      placar.bloqueados++;
      continue;
    }

    // A palavra final é do Stripe: cancelou há um minuto, não há o que avisar.
    let assinatura: unknown;
    try {
      assinatura = await stripe.subscriptions.retrieve(alvo.subscription_id);
    } catch (e) {
      // Sem ler o Stripe não se reserva: a próxima rodada tenta de novo.
      placar.pulados++;
      console.error(`nao li a assinatura ${alvo.subscription_id}:`, e);
      continue;
    }
    const chave = `amanha:${alvo.subscription_id}`;
    const valor = valorDaAssinatura(assinatura);
    const aplica = cobrancaDoTesteAindaVem(assinatura);

    const { error: erroReserva } = await supabase.from(TABELA).insert({
      chave,
      user_id: alvo.user_id,
      tipo: "amanha",
      contexto: { moeda: valor?.moeda ?? null, valor: valor?.unidadeMenor ?? null, cobranca_em: alvo.cobranca_em },
      // Não se aplica: a linha fica marcada para a pessoa não voltar à lista.
      ...(aplica ? {} : { erro: "cobranca nao vem mais (stripe)" }),
    });
    if (erroReserva) {
      placar.pulados++;
      continue;
    }
    if (!aplica) {
      placar.nao_se_aplica++;
      continue;
    }

    const idioma = idiomaDaMoeda(valor?.moeda);
    await mandar(chave, alvo.user_id, alvo.chat_id, {
      tipo: "amanha",
      idioma,
      nome: alvo.user_name,
      valor: valorEmTexto(valor?.unidadeMenor, valor?.moeda),
      dia: diaEmTexto(alvo.cobranca_em, idioma),
    });
  }

  // ── Cobrança recusada (enfileirada pelo webhook) ───────────────────────────
  for (const f of falhas) {
    if (bloqueados.has(f.user_id)) {
      placar.bloqueados++;
      await supabase.from(TABELA).update({ erro: "bot bloqueado" }).eq("chave", f.chave);
      continue;
    }
    const { data: u } = await supabase
      .from("users")
      .select("telegram_chat_id, name")
      .eq("id", f.user_id)
      .maybeSingle();
    if (!u?.telegram_chat_id) {
      placar.nao_se_aplica++;
      await supabase.from(TABELA).update({ erro: "sem telegram" }).eq("chave", f.chave);
      continue;
    }
    // Enfileirado de madrugada, mandado de manhã: a pessoa pode ter trocado o
    // cartão nesse meio-tempo. Fatura já paga (ou anulada) não vira aviso.
    try {
      const fatura = await stripe.invoices.retrieve(f.chave.replace(/^falhou:/, ""));
      if (fatura.status === "paid" || fatura.status === "void") {
        placar.nao_se_aplica++;
        await supabase.from(TABELA).update({ erro: `fatura ${fatura.status}` }).eq("chave", f.chave);
        continue;
      }
    } catch (e) {
      // Sem ler o Stripe, não manda: tenta na próxima rodada.
      placar.pulados++;
      console.error(`nao li a fatura de ${f.chave}:`, e);
      continue;
    }
    const moeda = f.contexto?.moeda ?? "brl";
    await mandar(f.chave, f.user_id, String(u.telegram_chat_id), {
      tipo: "falhou",
      idioma: idiomaDaMoeda(moeda),
      nome: u.name ?? null,
      valor: valorEmTexto(f.contexto?.valor, moeda),
    });
  }

  return json({ mode, amanha: amanha.length, falhou_na_fila: falhas.length, ...placar, hora_brt: hora });
});
