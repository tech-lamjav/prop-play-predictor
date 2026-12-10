// O catálogo de referência. É ele que define o FORMATO do catálogo: o espanhol
// é tipado por este objeto, então mensagem nova aqui sem par em espanhol não
// compila.
import { idioma } from "./idioma.ts";
import { vinculo } from "./vinculo.ts";

export const pt = {
  idioma,
  vinculo,
};
