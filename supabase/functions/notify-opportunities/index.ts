// ============================================================
// notify-opportunities — as oportunidades do dia no Telegram (08′)
// ============================================================
// #628: roda DE HORA EM HORA e cada pessoa recebe às 10h do relógio DELA
// (shared/planejador-local.ts), no máximo uma vez por dia local, com os jogos
// do dia local e no idioma dela. O texto é montado uma vez por grupo de
// idioma + fuso (./mensagem.ts). Quem está em Brasília continua às 10h.
//
// Era: cron diário (10h BRT, logo após a carga do dbt). O motor de valor já
// existe (dbt → fact_value_opportunities → get_futebol_value_board); esta
// função é SÓ o formato de entrega:
//
//   1. Lê o board (mesma fonte do site — zero lógica duplicada)
//   2. Jogos de HOJE ainda não iniciados → melhor pick por jogo → top 3
//      por Score, restrito à faixa Média para cima
//   3. SEM oportunidade boa → NÃO manda nada (o silêncio no dia fraco é o
//      que torna a mensagem crível no dia forte)
//   4. Envia pros dois segmentos (RPC get_opportunity_recipients):
//        A · futebol ativo (trial/assinante) — recebe sempre
//        B · reativação — até 2 envios sem clique, depois para
//   5. Links passam pelo redirecionador `go` (clique rastreado → zera o
//      contador do B e alimenta o funil enviado → clicou → registrou)
//
// A DM fala a língua do site: rótulo/Score/faixa/evidências portados de
// src/utils/futebol-score.ts. Sem nome de casa de aposta (decisão 08/07).
//
// ?mode=report → não envia; devolve, por grupo, os picks e quem receberia
// NESTA rodada (ensaio).
// Proteção: header `x-cron-secret` == env CRON_SECRET.
// Segredos (env): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN, CRON_SECRET.
// Runbook: NOTIFY_OPPORTUNITIES_SETUP.md
// ============================================================
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { generateTraceId, trackEvent } from "../shared/posthog.ts";
import { trackedUrl } from "../shared/links.ts";
import { chaveDeEntrega, chaveDoLink, chaveDoLote } from "../shared/atribuicao.ts";
import { carregarVitrine, filtrarPelaVitrine, ocultosAgora } from "../shared/mercados-ocultos.ts";
import { carregarLimiaresDeValor, filtrarCorteDeValor } from "../shared/corte-de-valor.ts";
import { logMessageRun } from "../shared/runs.ts";
import { carregarBloqueados, enviarDm } from "../shared/telegram.ts";
import {
  CONTEXTO_PADRAO,
  type ContextoDaPessoa,
  carregarContextos,
} from "../shared/contexto-da-pessoa.ts";
import { type Agenda, decidirEnvio } from "../shared/planejador-local.ts";
import { inicioDoDiaLocal } from "../shared/relogio.ts";
import { mercadoDoPainel, rotuloDoPalpite } from "../shared/rotulo-do-palpite.ts";
import {
  botoesDoDiario,
  ctaDoDiario,
  kickoffDate,
  type LinhaDoPainel,
  moldeDoDiario,
  picksDoDia,
} from "./mensagem.ts";

const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
// A campanha do diário. Era OMITIDA no link, e o `go` caía no default de
// retrocompatibilidade — o que funcionava, mas deixava o parâmetro invisível
// para quem lê o código, e impedia carimbar `campaign_type` no evento.
const CAMPANHA = "daily_opportunities";
const SITE = "https://www.smartbetting.app";

// O corte por número saiu na virada do Score de contexto (spec #301): 40 era
// da fórmula antiga e, na escala nova, selecionaria outro conjunto. Quem decide
// é a faixa publicada pelo backend, lida por ehFaixaPublicavel (./mensagem.ts).

// 10h locais; uma rodada atrasada ainda entrega até as 13h59 (ver o planejador).
const AGENDA: Agenda = { hora: 10, horasDeAtraso: 4 };

// Rótulos, mercado canônico e texto: shared/rotulo-do-palpite.ts e ./mensagem.ts.

// ── util ─────────────────────────────────────────────────────
// esc/trackedUrl vivem em shared/ (Onda 3 — estavam duplicados 1:1)
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

type BoardRow = LinhaDoPainel;

interface Recipient {
  user_id: string;
  chat_id: string;
  user_name: string | null;
  segment: "A" | "B";
  sends_without_click: number;
}

/** O grupo de quem recebe: o texto é o mesmo dentro dele. */
function grupoDe(contexto: ContextoDaPessoa): string {
  return `${contexto.idioma}|${contexto.fuso}`;
}

// O aviso de premissa sem dado NÃO entra na DM, e a duplicação da regra que
// existia aqui saiu junto. Medido: aparecia em 39% dos picks do top 3, e a
// distância de Score entre "tudo conferido" e "6+ sem dado" é de 4 pontos. Numa
// mensagem de três picks, isso é uma ressalva a cada três linhas sobre algo que
// não muda a decisão. Ele vive na folha de mercado, onde o leitor já está
// olhando premissa por premissa. Ver src/utils/futebol-sem-dado.ts.

async function sendDaily(
  supabase: any,
  userId: string,
  chatId: string,
  text: string,
  ctaUrl: string,
  ctaLabel: string,
  pickRows: any[],
): Promise<{ desfecho: "enviada" | "bloqueada"; messageId: number | null }> {
  const r = await enviarDm(supabase, userId, {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [...pickRows, [{ text: ctaLabel, url: ctaUrl }]] },
  });
  if (r.desfecho === "falhou") throw new Error(r.erro);
  return { desfecho: r.desfecho, messageId: r.messageId ?? null };
}

/**
 * A trava de um envio por dia local (#628). Grava `last_sent_at` SÓ se o
 * último envio é anterior ao início do dia local da pessoa — numa instrução
 * só, então duas rodadas sobrepostas não passam as duas. Sem linha de estado
 * ainda (primeiro diário da pessoa), a linha nasce com a trava.
 */
async function travarEnvioDoDia(
  supabase: any,
  r: Recipient,
  inicioDoDia: Date,
  agora: Date,
): Promise<boolean> {
  const { data: atualizada, error } = await supabase
    .from("opportunity_dispatch_state")
    .update({ last_sent_at: agora.toISOString() })
    .eq("user_id", r.user_id)
    .or(`last_sent_at.is.null,last_sent_at.lt.${inicioDoDia.toISOString()}`)
    .select("user_id");
  if (error) throw error;
  if ((atualizada ?? []).length > 0) return true;

  const { data: criada, error: insErr } = await supabase
    .from("opportunity_dispatch_state")
    .upsert(
      { user_id: r.user_id, segment: r.segment, sends_without_click: r.sends_without_click, last_sent_at: agora.toISOString() },
      { onConflict: "user_id", ignoreDuplicates: true },
    )
    .select("user_id");
  if (insErr) throw insErr;
  return (criada ?? []).length > 0;
}

async function devolverTrava(supabase: any, userId: string, anterior: string | null): Promise<void> {
  await supabase.from("opportunity_dispatch_state").update({ last_sent_at: anterior }).eq("user_id", userId);
}

serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "Unauthorized" }, 401);
  if (!TELEGRAM_BOT_TOKEN) return json({ error: "TELEGRAM_BOT_TOKEN not set" }, 500);

  const mode = new URL(req.url).searchParams.get("mode") || "send";
  const supabase = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "");
  const traceId = generateTraceId();

  try {
    // 1) board do dia — mesma fonte do site
    const { data: board, error: bErr } = await supabase.rpc("get_futebol_value_board");
    if (bErr) throw bErr;

    // 1b) a vitrine — MESMA fonte que o painel lê (migration 116), agora com o
    // PERÍODO e não só os nomes (migration 145). Sem isto o alerta vaza: o
    // painel esconde o mercado e a DM continua mandando.
    //
    // A data importa tanto quanto o nome (#439). Quando o handicap voltou com
    // corte de data, a lista de nomes esvaziou e a DM passou a tratá-lo como
    // liberado para TODOS os jogos, inclusive os anteriores ao corte, que o
    // painel esconde: três alertas entregues a 26 pessoas em 16/09.
    const vitrine = await carregarVitrine(supabase);
    const mercadosOcultos = vitrine.mercados;

    // 1c) o corte de valor (migration 144), da MESMA fonte do painel. A linha de
    // mercado com limiar que paga abaixo dele some da tela — e sem isto chegaria
    // no celular.
    const corte = await carregarLimiaresDeValor(supabase);

    const now = new Date();
    const naVitrine = filtrarCorteDeValor(
      filtrarPelaVitrine((board ?? []) as BoardRow[], mercadosOcultos, now.getTime()),
      corte.limiares,
    );

    // 2) destinatários + o relógio de cada um. O planejador decide quem recebe
    //    NESTA rodada: 10h locais, uma vez por dia local (trava pelo
    //    last_sent_at de opportunity_dispatch_state, que já existia).
    const { data: recData, error: rErr } = await supabase.rpc("get_opportunity_recipients");
    if (rErr) throw rErr;
    const todos = (recData ?? []) as Recipient[];
    const contextos = await carregarContextos(supabase, todos.map((r) => r.user_id));
    const contextoDe = (userId: string): ContextoDaPessoa => contextos.get(userId) ?? CONTEXTO_PADRAO;
    const ultimoEnvio = new Map<string, string | null>();
    if (todos.length > 0) {
      // A tabela inteira, e não `.in(ids)`: são centenas de ids, e o filtro vai
      // na URL. Ela só tem quem já recebeu o diário — o mesmo tamanho da lista.
      // Este mapa só ADIANTA o filtro: quem faltar nele (teto de linhas da
      // API) passa pelo planejador e esbarra na trava condicional abaixo, que é
      // a garantia de um envio por dia local.
      const { data: estados, error: eErr } = await supabase
        .from("opportunity_dispatch_state")
        .select("user_id, last_sent_at");
      if (eErr) throw eErr;
      for (const e of estados ?? []) ultimoEnvio.set(e.user_id, e.last_sent_at);
    }
    const daRodada = todos.filter((r) =>
      decidirEnvio(now, contextoDe(r.user_id).fuso, ultimoEnvio.get(r.user_id), AGENDA).recebe
    );

    // 3) os picks do dia LOCAL de cada grupo de idioma + fuso. Dia fraco →
    //    silêncio para o grupo (nada de "hoje não tem nada").
    const grupos = new Map<string, { contexto: ContextoDaPessoa; pessoas: Recipient[]; picks: BoardRow[] }>();
    for (const r of daRodada) {
      const contexto = contextoDe(r.user_id);
      const g = grupoDe(contexto);
      let grupo = grupos.get(g);
      if (!grupo) {
        grupo = { contexto, pessoas: [], picks: picksDoDia(naVitrine, now, contexto.fuso) };
        grupos.set(g, grupo);
      }
      grupo.pessoas.push(r);
    }
    const comPicks = [...grupos.values()].filter((g) => g.picks.length > 0);

    if (mode === "report") {
      return json({
        ok: true, mode,
        // `origem: "fallback"` significa que a vitrine do banco não respondeu e
        // a mensagem saiu pela lista embutida. Não é erro, mas também não é mais
        // garantia de DM correta: desde a #433 aquela lista está vazia, então o
        // escuro deixa passar todos os mercados — certo enquanto nenhum estiver
        // escondido, errado no dia em que um estiver e a lista não for
        // atualizada junto. É o sinal de que a vitrine pode estar desatualizada,
        // e sem ele isso sobreviveria em silêncio.
        // `ocultosAgora`, e não um map na vitrine inteira: o período já fechado
        // de um mercado que VOLTOU continua na lista, e reportá-lo como oculto
        // mentiria justamente para quem está conferindo o religar.
        vitrine: { origem: vitrine.origem, ocultos: ocultosAgora(mercadosOcultos) },
        // Mesma leitura para o corte: "fallback" é DM correta com limiar embutido.
        corte: { origem: corte.origem, limiares: corte.limiares },
        destinatarios_total: todos.length,
        nesta_rodada: daRodada.length,
        grupos: [...grupos.entries()].map(([g, grupo]) => ({
          grupo: g,
          picks: grupo.picks.map((p) => ({
            jogo: `${p.home_team_name} × ${p.away_team_name}`,
            pick: rotuloDoPalpite(p, grupo.contexto.idioma),
            odd: p.best_odd, score: p.score, faixa: p.faixa,
          })),
          destinatarios: grupo.pessoas.map((r) => ({
            segment: r.segment, user_name: r.user_name, sends_without_click: r.sends_without_click,
          })),
        })),
      });
    }

    if (comPicks.length === 0) {
      // o dia de silêncio é informação (telemetria). Rodada sem ninguém na hora
      // também cai aqui: de hora em hora, a maioria das rodadas é vazia.
      await logMessageRun(supabase, "notify-opportunities", { candidates: 0, sent: 0, ok: true });
      return json({
        ok: true, mode, picks: 0, sent: 0, nesta_rodada: daRodada.length,
        motivo: daRodada.length === 0 ? "ninguém na hora local nesta rodada" : "sem oportunidade acima do corte hoje",
      });
    }

    // 5) persiste os picks (referência dos botões "Registrar no Betinho" e do
    // histórico "enviado no Telegram" da tela de Oportunidades) — compartilhado
    // entre todos; upsert idempotente por (dia,jogo,aposta). O rótulo gravado é
    // o português, que é a identidade do pick; quem registra em espanhol grava
    // a aposta com o rótulo refeito (descricaoDoPick, #627).
    //
    // O pick vai TAMBÉM estruturado, com os números deste instante (ver migration
    // 091): o mart é full-refresh e re-escolhe a janela de odds, então em algumas
    // horas este pick pode não existir mais lá — e chance/valor/Score da janela da
    // manhã são DESTRUÍDOS quando a de fechamento entra (conferido: a devig só
    // guarda t24h enquanto o jogo é futuro). Se não gravar aqui, morre: o histórico
    // passa a mostrar o pick de fechamento em vez do que a pessoa recebeu, e não há
    // como liquidar green/red (não se liquida "Palmeiras −0,25" em texto).
    const unicos = new Map<string, BoardRow>();
    for (const g of comPicks) {
      for (const p of g.picks) unicos.set(`${p.fixture_id}|${p.market}|${p.outcome}|${p.line_value ?? ""}`, p);
    }
    const pickRows = [...unicos.values()].map((p) => ({
      fixture_id: p.fixture_id,
      sport: "Futebol",
      league: p.competition,
      betting_market: mercadoDoPainel(p.market),
      match_description: `${p.home_team_name} × ${p.away_team_name}`,
      bet_description: rotuloDoPalpite(p, "pt"),
      odds: p.best_odd,
      match_date: kickoffDate(p.kickoff_utc).toISOString(),
      market: p.market,
      outcome: p.outcome,
      line_value: p.line_value,
      janela_usada: p.janela_usada,
      score: p.score,
      faixa: p.faixa,
      edge: p.edge,
      prob_justa_fechamento: p.prob_justa_fechamento,
    }));
    const { data: savedPicks, error: pErr } = await supabase
      .from("daily_opportunity_picks")
      .upsert(pickRows, { onConflict: "sent_date,fixture_id,bet_description" })
      .select("id, fixture_id");
    if (pErr) throw pErr;
    const pickIdByFixture = new Map<number, string>(
      (savedPicks ?? []).map((r: any) => [Number(r.fixture_id), r.id as string])
    );

    // 6) envio + estado de cadência
    //
    // Quem bloqueou o bot sai da lista ANTES do laço, com uma consulta só: este é
    // o disparo mais largo do produto (centenas por dia) e era o que mais diluía
    // a taxa de clique com gente que não podia receber (#466). Pular aqui também
    // preserva o segmento B: sem isto, `sends_without_click` subiria a cada dia
    // para quem nunca viu a mensagem, e a régua de reativação se apagaria sozinha
    // com base num envio que não existiu.
    const bloqueadosSet = await carregarBloqueados(supabase);

    let sent = 0;
    let bloqueados = 0;
    let travados = 0;
    const porGrupo: Record<string, number> = {};
    const errors: string[] = [];
    for (const [g, grupo] of grupos) {
      if (grupo.picks.length === 0) continue;
      const { contexto, picks } = grupo;
      const molde = moldeDoDiario(picks, contexto);
      const botoes = botoesDoDiario(picks, pickIdByFixture, contexto.idioma);
      const cta = ctaDoDiario(picks, contexto.idioma);
      const hojeLocal = decidirEnvio(now, contexto.fuso, null, AGENDA).dia;

      for (const r of grupo.pessoas) {
        if (bloqueadosSet.has(r.user_id)) {
          bloqueados++;
          continue;
        }
        // A trava de um envio por dia local, ANTES de mandar: duas rodadas
        // sobrepostas não podem as duas passar pelo planejador e enviar. Quem
        // ganha a trava manda; se o envio não sai, a trava é devolvida.
        const anterior = ultimoEnvio.get(r.user_id) ?? null;
        const travou = await travarEnvioDoDia(supabase, r, inicioDoDiaLocal(hojeLocal, contexto.fuso), now);
        if (!travou) {
          travados++;
          continue;
        }
        let entregue = false;
        try {
          // O lote do diário é o DIA LOCAL: não há tabela de entregas aqui. Duas
          // execuções no mesmo dia produzem a MESMA entrega, que é o que impede
          // o reenvio de virar entrega nova no painel. Em Brasília é o mesmo
          // dia de antes.
          const batchId = await chaveDoLote(CAMPANHA, hojeLocal);
          const deliveryId = await chaveDeEntrega(CAMPANHA, hojeLocal, r.user_id);
          const sentAt = new Date().toISOString();
          const urls = new Map<number, string>();
          for (const p of picks) {
            const destino = `jogo-${p.fixture_id}`;
            urls.set(p.fixture_id, await trackedUrl(r.user_id, destino, CAMPANHA, {
              deliveryId,
              batchId,
              linkId: await chaveDoLink(deliveryId, destino),
              sentAt,
              segment: r.segment,
            }, contexto.idioma));
          }
          const text = molde((fixtureId) => urls.get(fixtureId) ?? SITE);
          const ctaUrl = await trackedUrl(r.user_id, cta.dest, CAMPANHA, {
            deliveryId,
            batchId,
            linkId: await chaveDoLink(deliveryId, cta.dest),
            sentAt,
            segment: r.segment,
          }, contexto.idioma);
          const { desfecho, messageId } = await sendDaily(supabase, r.user_id, r.chat_id, text, ctaUrl, cta.label, botoes);
          // Bloqueou agora → pula sem tocar na cadência, pelo mesmo motivo.
          if (desfecho === "bloqueada") {
            bloqueados++;
            continue;
          }
          entregue = true;

          const { error: upErr } = await supabase.from("opportunity_dispatch_state").upsert({
            user_id: r.user_id,
            segment: r.segment,
            sends_without_click: r.sends_without_click + 1, // clique zera via `go`
            last_sent_at: new Date().toISOString(),
          });
          if (upErr) throw upErr;

          sent++;
          porGrupo[g] = (porGrupo[g] ?? 0) + 1;
          await trackEvent(
            "daily_opportunities_sent",
            {
              segment: r.segment,
              picks_count: picks.length,
              top_score: picks[0].score,
              channel: "telegram",
              delivery_id: deliveryId,
              batch_id: batchId,
              campaign_id: CAMPANHA,
              campaign_type: CAMPANHA,
              opportunity_ids: picks.map(
                (p) => `${p.fixture_id}|${p.market}|${p.outcome}|${p.line_value ?? ""}`,
              ),
              // "aceito pelo Telegram", e não "lido" nem "recebido": a API não dá
              // confirmação de leitura, e nomear assim convidaria a ler o número
              // como audiência.
              sent_status: "success",
              telegram_message_id: messageId,
              idioma: contexto.idioma,
              fuso: contexto.fuso,
            },
            r.user_id,
            // O `delivery_id` COMO trace. O `traceId` da rodada continua existindo
            // para o log da execução, mas quem liga envio, clique e chegada é a
            // entrega — o trace da rodada é o mesmo para centenas de pessoas.
            deliveryId,
          ).catch(() => {});
        } catch (e) {
          errors.push(`${r.user_id}: ${(e as Error)?.message}`);
        } finally {
          // Não entregou: devolve a trava, para a próxima rodada da janela tentar.
          if (!entregue) await devolverTrava(supabase, r.user_id, anterior).catch(() => {});
        }
      }
    }

    // telemetria — só runs de envio (report é ensaio)
    await logMessageRun(supabase, "notify-opportunities", { candidates: daRodada.length, sent, errors, ok: true });

    return json({
      ok: true, mode,
      destinatarios: todos.length,
      nesta_rodada: daRodada.length,
      sent, bloqueados,
      // Quem o planejador liberou mas outra rodada já tinha travado o dia.
      ja_travados: travados,
      enviados_por_grupo: porGrupo,
      errors,
    });
  } catch (e) {
    console.error("notify-opportunities error:", e);
    if (mode === "send") {
      await logMessageRun(supabase, "notify-opportunities", { errors: [(e as Error)?.message ?? "erro"], ok: false });
    }
    return json({ error: (e as Error)?.message ?? "Internal error" }, 500);
  }
});
