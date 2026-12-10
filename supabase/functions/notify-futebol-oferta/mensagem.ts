// ============================================================
// mensagem.ts — o texto e a janela da oferta pós-teste (código PURO)
// ============================================================
// #630. O texto mora no catálogo (área `oferta`), no idioma da pessoa; a
// janela de silêncio é a do relógio dela. Testado em
// supabase/functions/tests/oferta.test.ts.
import { esc } from "../shared/format.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { type Agenda, decidirEnvio } from "../shared/planejador-local.ts";

/**
 * Só entre 09:00 e 22:59 do relógio da pessoa, igual ao resto do bot. O teste
 * dura 48 horas e pode vencer de madrugada; sem esta guarda, a oferta sairia às
 * 3. A regra de UMA oferta por pessoa para sempre é a reserva no banco, não o
 * planejador — por isso o último envio entra como nulo.
 */
const JANELA: Agenda = { hora: 9, horasDeAtraso: 14 };

export function dentroDaJanela(agora: Date, fuso: string): boolean {
  return decidirEnvio(agora, fuso, null, JANELA).recebe;
}

export function textoDaOferta(
  nome: string | null,
  contexto: Pick<ContextoDaPessoa, "idioma"> = CONTEXTO_PADRAO,
): { texto: string; botao: string } {
  const o = mensagens(contexto.idioma).oferta;
  return { texto: o.mensagem({ nome: nome ? esc(nome) : null }), botao: o.botao };
}
