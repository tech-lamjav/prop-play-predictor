// Espanhol pan-hispânico, por "tú" e sem voseo. Vocabulário no glossário
// (CONTEXT.md, "Vocabulario en español"): bankroll e não banca, captura e
// boleto, cuota.
import type { vinculo as referencia } from "../pt/vinculo.ts";

export const vinculo: typeof referencia = {
  boasVindas: (p) =>
    [
      `✅ *¡Conectado${p.nome ? `, ${p.nome}` : ""}!* Soy Betinho.`,
      "",
      "Desde ahora, por aquí:",
      "📸 registras apuestas con captura, texto o audio",
      "📊 sigues tu ROI real, la liquidación y tu bankroll",
      "📬 recibes las oportunidades del día y avisos",
    ].join("\n"),

  primeiraAposta: (p) =>
    [
      "*¿Registramos tu primera apuesta?*",
      "",
      "Envía una captura de la apuesta (1 por captura; si falta el monto, escríbelo en el mismo mensaje), o copia y adapta:",
      "",
      `\`Real Madrid vs Barcelona - Gana Real Madrid - Cuota 1.85 - ${p.valor}\``,
    ].join("\n"),

  linkExpirado:
    "Este enlace de conexión expiró. Vuelve al sitio y toca *Conectar mi Telegram* otra vez, o vincula tu cuenta con tu número abajo.",

  falhaAoVincular:
    "No pude vincular tu cuenta ahora. Vuelve al sitio e inténtalo de nuevo.",

  pedirContato: [
    "Para continuar, necesito confirmar tu teléfono y vincular tu cuenta.",
    "Toca *Enviar mi número* abajo para compartir tu contacto.",
  ].join("\n"),

  botaoEnviarNumero: "Enviar mi número",

  contatoSemNumero:
    "No pude identificar tu número de teléfono. Inténtalo de nuevo.",

  contaNaoEncontrada:
    "No encontré tu cuenta con ese número. Responde con el contacto otra vez o escribe a soporte.",
};
