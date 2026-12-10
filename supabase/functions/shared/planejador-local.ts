// ============================================================================
// shared/planejador-local.ts — "esta pessoa recebe nesta rodada?"
// ============================================================================
// #628. As mensagens com hora marcada (o diário às 10h, o resumo de segunda às
// 9h30) eram disparadas UMA vez, na hora de Brasília. Com gente em outro fuso,
// a rodada passa a ser de hora em hora e cada pessoa recebe quando o relógio
// DELA chega na hora-alvo.
//
// Regras, todas pelo fuso nomeado (shared/relogio.ts):
//   1. Hora-alvo local: antes dela, não recebe.
//   2. Janela de atraso: uma rodada que falhou (ou atrasou) ainda entrega até
//      `horasDeAtraso` depois da hora-alvo. Passou disso, o dia está perdido —
//      um "as oportunidades de hoje" às 19h chega com metade dos jogos já
//      começados, e uma mensagem velha ensina a ignorar a próxima.
//   3. No máximo um envio por dia LOCAL: o último envio no mesmo dia civil da
//      pessoa trava a rodada. Virou a meia-noite dela, destrava.
//
// Puro e testado em supabase/functions/tests/planejador-local.test.ts.
// ============================================================================

import { diaLocal, diaDaSemanaLocal, minutoDoDia } from "./relogio.ts";

export interface Agenda {
  /** Hora local (0–23) a partir da qual a pessoa recebe. */
  hora: number;
  /** Minuto da hora-alvo (0–59). */
  minuto?: number;
  /** Quantas horas depois da hora-alvo uma rodada atrasada ainda entrega. */
  horasDeAtraso: number;
  /** Só neste dia da semana local (0 = domingo … 6 = sábado). Ausente = todo dia. */
  diaDaSemana?: number;
}

export type Decisao =
  | { recebe: true; dia: string }
  | { recebe: false; motivo: "antes-da-hora" | "depois-da-janela" | "outro-dia-da-semana" | "ja-recebeu-hoje"; dia: string };

export function decidirEnvio(
  agora: Date,
  fuso: string,
  ultimoEnvio: Date | string | null | undefined,
  agenda: Agenda,
): Decisao {
  const dia = diaLocal(agora, fuso);
  if (agenda.diaDaSemana != null && diaDaSemanaLocal(agora, fuso) !== agenda.diaDaSemana) {
    return { recebe: false, motivo: "outro-dia-da-semana", dia };
  }
  const alvo = agenda.hora * 60 + (agenda.minuto ?? 0);
  const minuto = minutoDoDia(agora, fuso);
  if (minuto < alvo) return { recebe: false, motivo: "antes-da-hora", dia };
  if (minuto >= alvo + agenda.horasDeAtraso * 60) {
    return { recebe: false, motivo: "depois-da-janela", dia };
  }
  if (ultimoEnvio && diaLocal(new Date(ultimoEnvio), fuso) === dia) {
    return { recebe: false, motivo: "ja-recebeu-hoje", dia };
  }
  return { recebe: true, dia };
}
