// O centro de controle /mensagens: o que o Betinho manda e os interruptores.
// HTML do Telegram. Rótulo de botão é a AÇÃO (o que acontece ao tocar), e
// nunca leva emoji.

export const preferencias = {
  titulo: "📬 <b>O que eu te mando</b>",

  liquidacao: {
    nome: "🔔 Liquidação de apostas",
    ativada: "ativada",
    silenciada: "silenciada 🔕",
    explicacao:
      "Quando um jogo seu termina: fecho a aposta sozinho quando dá, ou te pergunto o resultado.",
  },

  resumo: {
    nome: "📊 Resumo semanal",
    ativado: "ativado",
    silenciado: "silenciado 🔕",
    explicacao: "Segunda de manhã: como fecharam seus últimos 7 dias.",
  },

  diario: {
    nome: "⚽ Oportunidades do dia",
    estado: "automático",
    explicacao: "Só em dia com pick bom. Se você não clica, ele para sozinho.",
  },

  alertas: {
    nome: "⚽ Alertas de oportunidades",
    ativados: "ativados",
    pausados: "pausados 🔕",
    indisponiveis: "indisponíveis",
    explicacao: "Quando uma oportunidade entra no painel antes do jogo.",
    semAcesso: (p: { preferenciaAtivada: boolean }): string =>
      `Seu acesso ao Futebol está inativo. A preferência está ${p.preferenciaAtivada ? "ativada" : "pausada"} e será mantida quando você voltar.`,
  },

  botoes: {
    silenciarLiquidacao: "Silenciar liquidação",
    reativarLiquidacao: "Reativar liquidação",
    silenciarResumo: "Silenciar resumo semanal",
    reativarResumo: "Reativar resumo semanal",
    pausarAlertas: "Pausar alertas de oportunidades",
    retomarAlertas: "Retomar alertas de oportunidades",
  },

  /** O aviso curto do toque (answerCallbackQuery). */
  avisos: {
    liquidacaoSilenciada: "🔕 Liquidação silenciada.",
    liquidacaoReativada: "🔔 Liquidação reativada.",
    resumoSilenciado: "Resumo semanal silenciado.",
    resumoReativado: "📊 Resumo semanal reativado.",
    alertasRetomados: "⚽ Alertas de oportunidades retomados.",
    alertasPausados: "🔕 Alertas de oportunidades pausados.",
  },
};
