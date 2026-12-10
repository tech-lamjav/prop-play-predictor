import type { resumo as referencia } from "../pt/resumo.ts";

// Glossário: bankroll, e não banca. A racha celebra el CONTROL (registro al
// día), nunca el volumen de apuestas.

export const resumo: typeof referencia = {
  cabecalho: "📊 <b>Tus últimos 7 días</b>",
  resultadoComUnidade: (p) =>
    `Resultado: <b>${p.unidades}</b> (${p.valor}) · ROI <b>${p.roi}</b>`,
  resultado: (p) => `Resultado: <b>${p.valor}</b> · ROI <b>${p.roi}</b>`,
  volume: (p) => `${p.n} apuestas cerradas`,
  melhorMercado: (p) => ` · mejor mercado: <b>${p.mercado}</b>`,

  positiva:
    "Cerraste en positivo. Lo importante ahora es entender <b>qué sostuvo ese resultado</b> (qué mercados y qué montos lo empujaron) para repetirlo con constancia, no por suerte.",
  neutra:
    "Variación controlada: ni ganancia ni pérdida relevante. Buen momento para <b>afinar</b>: dónde fuiste eficiente y dónde dejaste valor en la mesa.",
  negativa:
    "Una semana negativa es parte del juego. Lo que separa a quien evoluciona es el <b>proceso</b>, no el marcador de 7 días. Antes de la próxima racha, conviene revisar <b>monto, volumen y elección de mercado</b> con calma. Sin perseguir las pérdidas.",

  botaoVerBanca: "Ver mi bankroll",
  botaoSilenciar: "Silenciar resumen",
  silenciado: "Listo, no más resúmenes semanales. Para volver: /resumo",

  sequenciaNoRecibo: (p) => `🔥 ${p.dias}.º día seguido con el bankroll al día`,
  sequenciaNoResumo: (p) => `🔥 Racha activa: <b>${p.dias} días</b> con el bankroll al día`,
};
