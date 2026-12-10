import type { alerta as referencia } from "../pt/alerta.ts";

export const alerta: typeof referencia = {
  localeDasDatas: "es",
  hoje: "Hoy",
  amanha: "Mañana",

  titulo: (p) =>
    p.total === 1
      ? "⚽ <b>Nueva oportunidad en el panel</b>"
      : `⚽ <b>Nuevas oportunidades en el panel</b> · ${p.total} en total`,

  linhaDoPalpite: (p) =>
    `${p.palpite} · cuota ${p.odd} · Score <b>${p.score} · ${p.faixa}</b>`,

  maisNoPainel: (p) =>
    `<i>+ ${p.n} ${p.n === 1 ? "oportunidad más en el panel" : "oportunidades más en el panel"}.</i>`,
  aviso: "<i>Lectura de riesgo, no recomendación de apuesta.</i>",

  ctaUma: "Ver por qué esta oportunidad →",
  ctaVarias: "Ver las oportunidades en el panel →",
  botaoRegistrar: (p) => `Registrar: ${p.palpite}`,
};
