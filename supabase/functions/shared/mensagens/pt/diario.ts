// O resumo diário das oportunidades (notify-opportunities), às 10h do relógio
// de cada pessoa. HTML do Telegram. A linha do palpite e o botão Registrar são
// os do alerta de publicação (área `alerta`).

export const diario = {
  titulo: (p: { n: number }): string =>
    `⚽ <b>As oportunidades de hoje</b> · ${p.n} ${p.n === 1 ? "jogo" : "jogos"} com valor`,
  rodape: "<i>Score 0–100: quanto mais alto, mais confiança na pick.</i>",
  ctaUma: "Ver o porquê dessa pick →",
  ctaVarias: "Ver o porquê de cada pick →",
};
