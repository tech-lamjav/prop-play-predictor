// O catálogo de referência. É ele que define o FORMATO do catálogo: o espanhol
// é tipado por este objeto, então mensagem nova aqui sem par em espanhol não
// compila.
import { alerta } from "./alerta.ts";
import { conversa } from "./conversa.ts";
import { diario } from "./diario.ts";
import { idioma } from "./idioma.ts";
import { liquidacao } from "./liquidacao.ts";
import { oferta } from "./oferta.ts";
import { preferencias } from "./preferencias.ts";
import { registro } from "./registro.ts";
import { resumo } from "./resumo.ts";
import { vinculo } from "./vinculo.ts";

export const pt = {
  alerta,
  conversa,
  diario,
  idioma,
  liquidacao,
  oferta,
  preferencias,
  registro,
  resumo,
  vinculo,
};
