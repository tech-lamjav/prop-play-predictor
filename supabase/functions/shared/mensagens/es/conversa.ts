import type { conversa as referencia } from "../pt/conversa.ts";

export const conversa: typeof referencia = {
  ajuda: (p) =>
    [
      "🏀 *CÓMO ENVIAR TUS APUESTAS:*",
      "",
      "*📸 Captura de la apuesta:*",
      "• 1 apuesta por captura",
      "• Si falta algo (el monto), escríbelo junto",
      `• Ejemplo: [IMAGEN] + "${p.valor}"`,
      "",
      "*✍️ Texto:*",
      `\`Real Madrid vs Barcelona - Gana Real Madrid - Cuota 1.85 - ${p.valor}\``,
      "",
      "⚠️ *IMPORTANTE:*",
      "• 1 mensaje = 1 apuesta",
      "• Envía todo junto (imagen + texto)",
      "• Si no recibiste confirmación, reenvía la imagen",
    ].join("\n"),

  limiteDiario: (p) =>
    [
      "🚫 *¡Llegaste al límite diario!*",
      "",
      `Usaste las ${p.limite} apuestas gratis del día.`,
      "",
      "Para seguir registrando, entra a:",
      p.url,
    ].join("\n"),

  lembretesSilenciados:
    "🔕 Listo, ya no te envío recordatorios de liquidación. Para volver, envía /lembretes.",
  lembretesReativados:
    "🔔 ¡Recordatorios reactivados! Cuando termine un partido tuyo, te escribo aquí para cerrar la apuesta.",

  ofertasSilenciadas:
    "Listo, ya no te envío mensajes sobre planes. Los recordatorios de tus apuestas siguen igual. Para volver, envía /ofertas otra vez.",
  ofertasReativadas:
    "Listo, te vuelvo a avisar cuando haya novedades de planes. Para detenerlo otra vez, envía /ofertas.",

  resumoSilenciado:
    "Ok, ya no te envío el resumen semanal. Para volver, envía /resumo otra vez.",
  resumoReativado:
    "📊 ¡Resumen semanal reactivado! Cada lunes por la mañana te envío cómo cerraron tus últimos 7 días.",

  contaNaoAchadaNoBotao: "No encontré tu cuenta. Envía /start para sincronizar.",
};
