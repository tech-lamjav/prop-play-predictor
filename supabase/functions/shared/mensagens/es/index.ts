import type { Catalogo } from "../index.ts";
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

export const es: Catalogo = {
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
