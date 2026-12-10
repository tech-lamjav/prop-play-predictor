// A conversa do dia a dia: ajuda, limite do plano grátis e as respostas dos
// atalhos (/silenciar, /lembretes, /ofertas, /resumo). Markdown do Telegram.

export const conversa = {
  /** Como mandar uma aposta. `valor` é um valor de exemplo na moeda da pessoa. */
  ajuda: (p: { valor: string }): string =>
    [
      "🏀 *COMO ENVIAR SUAS APOSTAS:*",
      "",
      "*📸 Screenshot da aposta:*",
      "• 1 aposta por print",
      "• Se faltar algo (valor), escreva junto",
      '• Exemplo: [IMAGEM] + "100 reais"',
      "",
      "*✍️ Texto:*",
      `\`Lakers vs Warriors - LeBron 25+ pontos - Odd 1.85 - ${p.valor}\``,
      "",
      "⚠️ *IMPORTANTE:*",
      "• 1 mensagem = 1 aposta",
      "• Envie tudo junto (imagem + texto)",
      "• Se não recebeu confirmação, reenvie a imagem",
    ].join("\n"),

  /** O limite diário do plano grátis, com o link da página de planos. */
  limiteDiario: (p: { limite: number; url: string }): string =>
    [
      "🚫 *Limite Diário Atingido!*",
      "",
      `Você atingiu o limite de ${p.limite} apostas grátis por dia.`,
      "",
      "Para continuar apostando, acesse:",
      p.url,
    ].join("\n"),

  lembretesSilenciados:
    "🔕 Beleza — parei com os lembretes de liquidação. Pra voltar, é só mandar /lembretes.",
  lembretesReativados:
    "🔔 Lembretes reativados! Quando um jogo seu terminar, eu te chamo aqui pra fechar a aposta.",

  ofertasSilenciadas:
    "Beleza — parei com as mensagens sobre planos. Os lembretes das suas apostas continuam normais. Pra voltar, é só mandar /ofertas de novo.",
  ofertasReativadas:
    "Pronto, voltei a te avisar quando houver novidade de plano. Pra parar de novo, manda /ofertas.",

  resumoSilenciado:
    "Ok — parei com o resumo semanal. Pra voltar, é só mandar /resumo de novo.",
  resumoReativado:
    "📊 Resumo semanal reativado! Toda segunda de manhã eu te mando como fecharam seus últimos 7 dias.",

  /** Toque em botão de quem não tem conta vinculada. */
  contaNaoAchadaNoBotao: "Não achei sua conta. Manda /start pra sincronizar.",
};
