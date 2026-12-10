import type { preferencias as referencia } from "../pt/preferencias.ts";

export const preferencias: typeof referencia = {
  titulo: "📬 <b>Lo que te envío</b>",

  liquidacao: {
    nome: "🔔 Liquidación de apuestas",
    ativada: "activada",
    silenciada: "silenciada 🔕",
    explicacao:
      "Cuando termina un partido tuyo: cierro la apuesta solo cuando puedo, o te pregunto el resultado.",
  },

  resumo: {
    nome: "📊 Resumen semanal",
    ativado: "activado",
    silenciado: "silenciado 🔕",
    explicacao: "Los lunes por la mañana: cómo cerraron tus últimos 7 días.",
  },

  diario: {
    nome: "⚽ Oportunidades del día",
    estado: "automático",
    explicacao: "Solo en días con un buen pick. Si no haces clic, se detiene solo.",
  },

  alertas: {
    nome: "⚽ Alertas de oportunidades",
    ativados: "activadas",
    pausados: "pausadas 🔕",
    indisponiveis: "no disponibles",
    explicacao: "Cuando entra una oportunidad en el panel antes del partido.",
    semAcesso: (p) =>
      `Tu acceso a Fútbol está inactivo. La preferencia está ${p.preferenciaAtivada ? "activada" : "pausada"} y se mantendrá cuando vuelvas.`,
  },

  botoes: {
    silenciarLiquidacao: "Silenciar liquidación",
    reativarLiquidacao: "Reactivar liquidación",
    silenciarResumo: "Silenciar resumen semanal",
    reativarResumo: "Reactivar resumen semanal",
    pausarAlertas: "Pausar alertas de oportunidades",
    retomarAlertas: "Reanudar alertas de oportunidades",
  },

  avisos: {
    liquidacaoSilenciada: "🔕 Liquidación silenciada.",
    liquidacaoReativada: "🔔 Liquidación reactivada.",
    resumoSilenciado: "Resumen semanal silenciado.",
    resumoReativado: "📊 Resumen semanal reactivado.",
    alertasRetomados: "⚽ Alertas de oportunidades reanudadas.",
    alertasPausados: "🔕 Alertas de oportunidades pausadas.",
  },
};
