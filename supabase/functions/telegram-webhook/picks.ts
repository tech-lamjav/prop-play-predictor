// ============================================================
// picks.ts — registro de aposta a partir do daily (item 15)
// ============================================================
// Extraído de index.ts na Onda 6b da revisão (split mecânico, move-only).
import { telegramCall } from "./telegram-api.ts";
import { numeroDeExemplo, textoDoReciboDaOportunidade } from "./recibo.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { descricaoDoPick } from "../shared/rotulo-do-palpite.ts";

// ============================================================
// Registrar aposta da "oportunidade do dia" (item 15) — botões de stake
// ============================================================

// Unidade efetiva do usuário em R$ (fixo = valor; percentual = % da banca).
// null = não configurada → só oferece "Outro valor".
async function effectiveUnit(
  supabase: any,
  userId: string,
): Promise<number | null> {
  const { data } = await supabase
    .from("users")
    .select("unit_value, unit_calculation_method, bank_amount")
    .eq("id", userId)
    .maybeSingle();
  const u = Number(data?.unit_value);
  if (!u || u <= 0) return null;
  if (data.unit_calculation_method === "percentual") {
    const bank = Number(data.bank_amount);
    if (!bank || bank <= 0) return null;
    return Math.round(bank * (u / 100) * 100) / 100;
  }
  return u;
}

// Cria a aposta pendente a partir de um pick do daily. channel 'futebol' marca
// a origem (loop Análise→Betinho); processed_data guarda o pick pra auditoria.
type PickSource = "daily_opportunities" | "published_opportunities";

async function registerPickBet(
  supabase: any,
  userId: string,
  pick: any,
  stake: number,
  source: PickSource = "daily_opportunities",
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
) {
  const odds = Number(pick.odds);
  // #627: a descrição sai no idioma de quem registrou (o veredito entende os
  // dois); o mercado segue o canônico do pick, que é o que a liquidação lê.
  const descricao = descricaoDoPick(pick, contexto.idioma);
  return await supabase
    .from("bets")
    .insert({
      user_id: userId,
      bet_type: "single",
      sport: pick.sport || "Futebol",
      league: pick.league || null,
      betting_market: pick.betting_market || null,
      match_description: pick.match_description,
      bet_description: descricao,
      odds,
      stake_amount: stake,
      potential_return: Math.round(stake * odds * 100) / 100,
      status: "pending",
      bet_date: new Date().toISOString(),
      match_date: pick.match_date || null,
      channel: "futebol",
      raw_input: source === "published_opportunities"
        ? "[oportunidade publicada]"
        : "[oportunidade do dia]",
      processed_data: { source, pick_id: pick.id },
    })
    .select("id")
    .maybeSingle();
}

// O recibo sai de recibo.ts (puro, testado), no idioma e na moeda da pessoa.
function pickReceiptHtml(
  pick: any,
  stake: number,
  streakLine?: string | null,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  return textoDoReciboDaOportunidade(
    { ...pick, bet_description: descricaoDoPick(pick, contexto.idioma) },
    stake,
    contexto,
    streakLine,
  );
}

// pergunta o valor por force_reply e guarda o prompt (o interceptador lê depois)
async function sendStakePrompt(
  supabase: any,
  chatId: string | number,
  userId: string,
  pickId: string,
  text: string,
  source: PickSource = "daily_opportunities",
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): Promise<void> {
  const placeholder = mensagens(contexto.idioma).registro.exemploDeValor({
    valor: numeroDeExemplo(contexto),
  });
  const sent = await telegramCall<{ result?: { message_id: number } }>(
    "sendMessage",
    {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: { force_reply: true, input_field_placeholder: placeholder },
    },
  );
  const promptId = sent?.result?.message_id;
  if (promptId) {
    await supabase.from("stake_prompts").insert({
      chat_id: String(chatId),
      message_id: promptId,
      pick_id: pickId,
      user_id: userId,
      source,
    });
  }
}

export { effectiveUnit, pickReceiptHtml, registerPickBet, sendStakePrompt };
export type { PickSource };
