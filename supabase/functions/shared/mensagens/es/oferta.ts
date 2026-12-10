import type { oferta as referencia } from "../pt/oferta.ts";

export const oferta: typeof referencia = {
  mensagem: (p) =>
    [
      `⚽ <b>${p.nome ? `${p.nome}, terminó` : "Terminó"} tu prueba de fútbol.</b>`,
      "",
      "Mientras estuvo activa, viste las oportunidades del día con la nota de cada una y el motivo detrás de ella: la misma lectura que usamos por dentro.",
      "",
      "El acceso está en pausa. Para volver a verlo, solo tienes que suscribirte.",
      "",
      "¿No quieres mensajes sobre planes? Envía /ofertas y dejo de enviarlos.",
    ].join("\n"),
  botao: "Ver los planes de fútbol",
};
