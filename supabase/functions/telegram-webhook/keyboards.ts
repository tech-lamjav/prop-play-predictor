// ============================================================
// keyboards.ts — teclados inline do bot (código PURO, sem env)
// ============================================================
// Separado de telegram-api.ts pra ser testável sem --allow-env: importar
// telegram-api.ts puxa config.ts, que lê Deno.env no topo do módulo (o
// `deno test` do CI roda sem permissões). Mesmo motivo do digest.ts ser
// auto-contido. Testado no CI: supabase/functions/tests/confirmation.test.ts
import { IDIOMA_PADRAO, type Idioma } from "../shared/contexto-da-pessoa.ts"
import { mensagens } from "../shared/mensagens/index.ts"
import { noIdioma } from "../shared/link-no-idioma.ts"

// Espelha config.ts BETS_DASHBOARD_URL (constante pura; manter em sincronia).
const BETS_DASHBOARD_URL = "https://www.smartbetting.app/bets"

// Teclado do recibo de registro: ações direto na mensagem em vez do "textão"
// com link. [✅ Green][❌ Red] reusam o handler settle:<id>:<won|lost> (o mesmo
// do lembrete/auto-liquidação — status='pending' guarda contra toque duplo).
// [✏️ Editar] abre o site JÁ no modal de edição desta aposta (?edit=<id>);
// [📊 Ver banca] abre o dashboard. Em espanhol os rótulos vêm sem emoji
// (decisão da #624) e os links abrem o site em espanhol.
function confirmationKeyboard(
  betId: string,
  idioma: Idioma = IDIOMA_PADRAO,
): { inline_keyboard: Array<Array<Record<string, string>>> } {
  const b = mensagens(idioma).registro.botoes
  return {
    inline_keyboard: [
      [
        { text: b.green, callback_data: `settle:${betId}:won` },
        { text: b.red, callback_data: `settle:${betId}:lost` }
      ],
      [
        { text: b.editar, url: noIdioma(`${BETS_DASHBOARD_URL}?edit=${betId}`, idioma) },
        { text: b.verBanca, url: noIdioma(BETS_DASHBOARD_URL, idioma) }
      ]
    ]
  }
}

// Green/Red + "Outras opções": o que sobra do lembrete depois do Parar
// lembretes e do Corrigir (#626: no idioma da pessoa).
function tecladoSoDeLiquidar(
  betId: string,
  idioma: Idioma = IDIOMA_PADRAO,
): { inline_keyboard: Array<Array<Record<string, string>>> } {
  const b = mensagens(idioma).liquidacao.botoes
  return {
    inline_keyboard: [
      [
        { text: b.green, callback_data: `settle:${betId}:won` },
        { text: b.red, callback_data: `settle:${betId}:lost` }
      ],
      [{ text: b.outrasOpcoes, url: noIdioma(BETS_DASHBOARD_URL, idioma) }]
    ]
  }
}

export { BETS_DASHBOARD_URL, confirmationKeyboard, tecladoSoDeLiquidar }
