import type { registro as referencia } from "../pt/registro.ts";

// O esporte é gravado em português; a tabela da leitura em espanhol mora em
// shared/esportes.ts (as chaves são português gravado, não texto do Betinho).
import { ESPORTE_EM_ESPANHOL } from "../../esportes.ts";

export const registro: typeof referencia = {
  esporte: (nome) => ESPORTE_EM_ESPANHOL[nome] ?? nome,

  tipo: {
    single: "Simple",
    multiple: "Combinada",
    system: "Sistema",
  },

  recibo: (p) =>
    [
      "🎯 *¡Apuesta registrada!*",
      "",
      "📊 *Detalles de la apuesta:*",
      `• *Tipo:* ${p.tipo}`,
      `• *Deporte:* ${p.esporte}${p.liga ? ` (${p.liga})` : ""}`,
      `• *Partido:* ${p.jogo}`,
      `• *Apuesta:* ${p.aposta}`,
      `• *Cuota:* ${p.odd}`,
      `• *Monto:* ${p.valor}`,
      `• *Retorno posible:* ${p.retorno}`,
      ...(p.sequencia ? ["", p.sequencia] : []),
      "",
      "Cuando termine el partido, te aviso el resultado. ¿Ya terminó? Márcalo aquí 👇",
    ].join("\n"),

  botoes: {
    green: "Ganada",
    red: "Perdida",
    editar: "Editar",
    verBanca: "Ver bankroll",
  },

  reciboDaOportunidade: (p) =>
    [
      `✅ <b>¡Registrada en Betinho!</b>`,
      "",
      `<b>${p.aposta}</b>`,
      p.jogo,
      `${p.valor} · cuota ${p.odd} · retorno ${p.retorno}`,
      ...(p.sequencia ? ["", p.sequencia] : []),
      "",
      `Está pendiente: cuando termine el partido, la cierro por ti. 📊 ${p.url}`,
    ].join("\n"),

  quantoVaiColocar: (p) =>
    `📋 Registrar <b>${p.aposta}</b> (cuota ${p.odd})\n¿Cuánto vas a apostar?`,
  quantoColocou: (p) =>
    `📋 Registrar <b>${p.aposta}</b> (cuota ${p.odd})\n¿Cuánto apostaste? Responde con el monto aquí 👇`,
  qualValor: "¿Qué monto? Responde con el número aquí 👇",
  exemploDeValor: (p) => `Ej.: ${p.valor}`,

  botaoUmaUnidade: (p) => `1 unidad · ${p.valor}`,
  botaoMeiaUnidade: (p) => `½ unidad · ${p.valor}`,
  botaoOutroValor: "Otro monto",

  valorNaoEntendido: (p) =>
    `No entendí el monto 🤔 Envía solo el número, por ejemplo: ${p.valor}`,
  falhaAoRegistrar: "Algo falló al registrar. Inténtalo de nuevo.",
  oportunidadeExpirada: "Esta oportunidad ya venció 🕑",
  semUnidade: "Configura tu unidad en el sitio o toca Otro monto.",
  registrado: "✅ ¡Registrada!",
};
