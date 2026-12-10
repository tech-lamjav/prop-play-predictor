import type { Catalogo } from "../index.ts";
import { conversa } from "./conversa.ts";
import { idioma } from "./idioma.ts";
import { preferencias } from "./preferencias.ts";
import { vinculo } from "./vinculo.ts";

export const es: Catalogo = {
  conversa,
  idioma,
  preferencias,
  vinculo,
};
