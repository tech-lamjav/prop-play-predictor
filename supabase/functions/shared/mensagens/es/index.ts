import type { Catalogo } from "../index.ts";
import { conversa } from "./conversa.ts";
import { idioma } from "./idioma.ts";
import { preferencias } from "./preferencias.ts";
import { registro } from "./registro.ts";
import { vinculo } from "./vinculo.ts";

export const es: Catalogo = {
  conversa,
  idioma,
  preferencias,
  registro,
  vinculo,
};
