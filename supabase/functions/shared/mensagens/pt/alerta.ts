// O alerta de oportunidade publicada no painel (notify-published-opportunities).
// HTML do Telegram. Textos dinâmicos chegam já escapados.

export const alerta = {
  /** O locale das datas ("Sáb 06/09"). */
  localeDasDatas: "pt-BR",
  hoje: "Hoje",
  amanha: "Amanhã",

  titulo: (p: { total: number }): string =>
    p.total === 1
      ? "⚽ <b>Nova oportunidade mapeada</b>"
      : `⚽ <b>Novas oportunidades mapeadas</b> · ${p.total} no painel`,

  /** "Mais de 2,5 gols · odd 1.85 · Score 72 · Alta". */
  linhaDoPalpite: (p: { palpite: string; odd: number; score: number; faixa: string }): string =>
    `${p.palpite} · odd ${p.odd} · Score <b>${p.score} · ${p.faixa}</b>`,

  maisNoPainel: (p: { n: number }): string =>
    `<i>+ ${p.n} ${p.n === 1 ? "oportunidade no painel" : "oportunidades no painel"}.</i>`,
  aviso: "<i>Leitura de risco, não recomendação de aposta.</i>",

  ctaUma: "Ver o porquê dessa pick →",
  ctaVarias: "Ver oportunidades no painel →",
  botaoRegistrar: (p: { palpite: string }): string => `📋 Registrar: ${p.palpite}`,
};
