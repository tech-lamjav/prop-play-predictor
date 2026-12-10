import type { liquidacao as referencia } from "../pt/liquidacao.ts";

// Glossário (CONTEXT.md, "Vocabulario en español"): ganada e perdida, nunca
// green e red; "a medias" como no site; bankroll, e não banca.

const NOME: Record<string, [string, string]> = {
  won: ["ganada", "ganadas"],
  lost: ["perdida", "perdidas"],
  half_won: ["ganada a medias", "ganadas a medias"],
  half_lost: ["perdida a medias", "perdidas a medias"],
  void: ["anulada", "anuladas"],
};

export const liquidacao: typeof referencia = {
  separadorDoPlacar: "-",

  placar: (p) =>
    `🏁 ${p.casa} <b>${p.placar}</b> ${p.fora}: final${
      p.tempoNormal ? ` <i>(${p.tempoNormal} en los 90 minutos)</i>` : ""
    }`,

  suaAposta: (p) =>
    `Tu apuesta: <b>${p.aposta}</b>\n${p.valor} · cuota ${p.odd} · retorno ${p.retorno}`,

  perguntaBateu: "Según el marcador, esta <b>salió</b> ✅ ¿Lo confirmas?",
  perguntaNaoBateu: "Según el marcador, esta <b>no salió</b> ❌ ¿Lo confirmas?",
  perguntaComoFoi: "¿Y? ¿Cómo te fue?",

  generica: (p) =>
    `⏱️ Tu partido ya debería haber terminado:\n\n${p.jogo}${p.aposta}\n\n¿Cómo te fue?`,

  fechada: {
    won: {
      cabecalho: "✅ <b>Cerré tu apuesta: ¡ganada!</b>",
      resultado: (p) => `Ganancia: <b>+${p.valor}</b> · bankroll actualizado 📊`,
    },
    lost: {
      cabecalho: "❌ <b>Cerré tu apuesta: perdida.</b>",
      resultado: (p) =>
        `Pérdida: <b>−${p.valor}</b> · es parte del juego. Bankroll actualizado 📊`,
    },
    void: {
      cabecalho: "↔️ <b>Cerré tu apuesta: anulada.</b>",
      resultado: (p) => `La línea quedó justa: monto devuelto <b>${p.valor}</b>`,
    },
    half_won: {
      cabecalho: "✅ <b>Cerré tu apuesta: ¡ganada a medias!</b>",
      resultado: (p) =>
        `La mitad ganó y la otra mitad se devolvió. Ganancia: <b>+${p.valor}</b> · bankroll actualizado 📊`,
    },
    half_lost: {
      cabecalho: "❌ <b>Cerré tu apuesta: perdida a medias.</b>",
      resultado: (p) =>
        `La mitad se devolvió y la otra mitad se perdió. Pérdida: <b>−${p.valor}</b> · bankroll actualizado 📊`,
    },
  },

  linhaDaFechada: (p) => `<b>${p.aposta}</b> · ${p.valor} · cuota ${p.odd}`,
  notaDaFechada:
    "<i>La cerré con el marcador de los 90 minutos. ¿Me equivoqué? Toca Corregir.</i>",

  contagem: (v, n) => `${n} ${(NOME[v] ?? [v, v])[n === 1 ? 0 : 1]}`,
  digestCabecalho: (p) => `🏁 <b>Cerré ${p.n} apuestas: ${p.contagem}</b>`,
  devolvida: "devuelta",
  saldo: (p) => `Balance: <b>${p.valor}</b> · bankroll actualizado 📊`,
  notaDoDigest:
    "<i>Las cerré con el marcador de los 90 minutos. ¿Me equivoqué en alguna? Toca Corregir.</i>",
  apostaSemNome: "apuesta",

  botoes: {
    green: "Ganada",
    red: "Perdida",
    outrasOpcoes: "Otras opciones ↗",
    pararLembretes: "Dejar de recordarme",
    corrigir: "↩️ Corregir",
    corrigirPeloSite: "Corregir en el sitio",
    verBanca: "Ver mi bankroll",
  },

  semMaisLembretes: "🔕 Listo, no te recuerdo más. Para reactivarlo, envía /lembretes.",
  naoAcheiAposta: "No encontré esta apuesta en tu cuenta.",
  naoEstaMaisLiquidada: "Esta apuesta ya no está cerrada 👍",
  falhaAoDesfazer: "Algo falló al deshacer. Inténtalo de nuevo.",
  desfeita: (p) => `↩️ Deshecho: volvió a pendiente.\n\n${p.base}\n\n¿Cómo te fue?`,
  alertaDesfeito: "↩️ Deshecho.",
  toqueNaoEntendido: "No entendí ese toque 🤔",
  jaEstavaRegistrada: "Esta ya estaba registrada 👍",
  falhaAoRegistrar: "Algo falló al registrar. Inténtalo de nuevo.",
  alertaGanha: "✅ ¡Ganada registrada!",
  alertaPerdida: "❌ Perdida registrada.",

  registradaGanha: (p) =>
    `✅ <b>¡Ganada registrada!</b>\n\n${p.base}\nGanancia: +${p.valor}\n\nBankroll actualizado 📊 ${p.url}`,
  registradaPerdida: (p) =>
    `❌ <b>Perdida registrada.</b>\n\n${p.base}\nPérdida: −${p.valor}\n\nEs parte del juego. Bankroll actualizado 📊 ${p.url}`,
  registradaComo: (p) => `Registrada como <b>${p.status}</b>.\n\n${p.base}`,
  nomeDoStatus: (status) =>
    ({ ...Object.fromEntries(Object.entries(NOME).map(([k, v]) => [k, v[0]])), cashout: "cashout", pending: "pendiente" } as Record<string, string>)[status] ?? status,
};
