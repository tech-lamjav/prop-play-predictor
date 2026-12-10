// ============================================================
// prefs.ts — centro de controle /mensagens (código PURO)
// ============================================================
// Onda 6 da revisão / embrião do item 17 (preferências): o usuário pergunta
// "o que eu recebo do Betinho?" e controla cada recorrente num lugar só.
// O mute continuava existindo espalhado (🔕 na liquidação, botão no resumo);
// aqui é a visão consolidada. Testado no CI: tests/prefs.test.ts
//
// O texto vem do catálogo do bot (shared/mensagens/*/preferencias.ts), no
// idioma da pessoa (#624). O idioma é opcional e o padrão é o português, que é
// o que este centro sempre mostrou.
import type { Idioma } from "../shared/contexto-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";

export interface MessagePrefs {
  settlementMuted: boolean;
  weeklyMuted: boolean;
  publicationEnabled: boolean;
  publicationAvailable: boolean;
}

export function prefsText(p: MessagePrefs, idioma: Idioma = "pt"): string {
  const m = mensagens(idioma).preferencias;
  const liq = p.settlementMuted ? m.liquidacao.silenciada : m.liquidacao.ativada;
  const res = p.weeklyMuted ? m.resumo.silenciado : m.resumo.ativado;
  const publication = p.publicationAvailable
    ? (p.publicationEnabled ? m.alertas.ativados : m.alertas.pausados)
    : m.alertas.indisponiveis;
  const publicationExplanation = p.publicationAvailable
    ? m.alertas.explicacao
    : m.alertas.semAcesso({ preferenciaAtivada: p.publicationEnabled });
  return [
    m.titulo,
    "",
    `${m.liquidacao.nome} — <b>${liq}</b>`,
    `<i>${m.liquidacao.explicacao}</i>`,
    "",
    `${m.resumo.nome} — <b>${res}</b>`,
    `<i>${m.resumo.explicacao}</i>`,
    "",
    `${m.diario.nome} — <b>${m.diario.estado}</b>`,
    `<i>${m.diario.explicacao}</i>`,
    "",
    `${m.alertas.nome} — <b>${publication}</b>`,
    `<i>${publicationExplanation}</i>`,
  ].join("\n");
}

// Rótulo do botão reflete a AÇÃO (o que acontece ao tocar), não o estado.
export function prefsKeyboard(p: MessagePrefs, idioma: Idioma = "pt"): unknown[][] {
  const b = mensagens(idioma).preferencias.botoes;
  return [
    [{ text: p.settlementMuted ? b.reativarLiquidacao : b.silenciarLiquidacao, callback_data: "prefliq" }],
    [{ text: p.weeklyMuted ? b.reativarResumo : b.silenciarResumo, callback_data: "prefres" }],
    [{ text: p.publicationEnabled ? b.pausarAlertas : b.retomarAlertas, callback_data: "prefpub" }],
  ];
}
