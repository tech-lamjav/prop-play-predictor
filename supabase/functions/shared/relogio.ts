// ============================================================================
// shared/relogio.ts — o relógio de quem recebe
// ============================================================================
// Spec #620. Até aqui o Betinho só conhecia Brasília, e cada função fazia a
// conta do seu jeito: `getUTCHours() - 3` num lugar, "03:00Z é meia-noite" em
// outro, `America/Cuiaba` (que é UTC-4!) num terceiro. Esta é a régua única, e
// ela recebe o fuso como parâmetro.
//
// ⚠️ TUDO PELO FUSO NOMEADO, NUNCA SOMANDO HORAS. Somar 24h para achar
// "amanhã", ou subtrair 3h para achar Brasília, só funciona onde o relógio não
// muda — e Chile, México e Paraguai mudam, ou mudaram, de horário. O `Intl`
// sabe a regra de cada lugar em cada data; a soma não sabe de nenhum.
// ============================================================================

/** As partes de um instante no relógio de um fuso. */
function partes(instante: Date, fuso: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, number> = {};
  for (const { type, value } of fmt.formatToParts(instante)) {
    if (type !== "literal") p[type] = Number(value);
  }
  return {
    ano: p.year,
    mes: p.month,
    dia: p.day,
    hora: p.hour % 24,
    minuto: p.minute,
    segundo: p.second,
  };
}

/** O dia civil no fuso, como `YYYY-MM-DD`. Serve para comparar dias. */
export function diaLocal(instante: Date | string, fuso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso }).format(
    new Date(instante),
  );
}

/** A hora (0–23) no relógio do fuso. */
export function horaLocal(instante: Date, fuso: string): number {
  return partes(instante, fuso).hora;
}

/** A hora e o minuto no relógio do fuso, em minutos desde a meia-noite. */
export function minutoDoDia(instante: Date, fuso: string): number {
  const p = partes(instante, fuso);
  return p.hora * 60 + p.minuto;
}

/** O dia da semana no fuso: 0 = domingo … 6 = sábado. */
export function diaDaSemanaLocal(instante: Date, fuso: string): number {
  const [a, m, d] = diaLocal(instante, fuso).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Quantos minutos o fuso está À FRENTE do UTC naquele instante (Bogotá = −300). */
function deslocamentoEmMinutos(instante: Date, fuso: string): number {
  const p = partes(instante, fuso);
  const comoSeFosseUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return Math.round((comoSeFosseUtc - instante.getTime()) / 60_000);
}

/** O dia seguinte a um `YYYY-MM-DD`, em calendário (sem fuso: é aritmética de data). */
export function diaSeguinte(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
}

/**
 * O instante UTC em que começa um dia civil no fuso.
 *
 * A primeira estimativa usa o deslocamento do meio-dia UTC daquele dia; a
 * segunda confere no próprio instante achado. Duas passadas bastam porque a
 * meia-noite só fica errada quando a troca de horário cai entre as duas
 * leituras — e aí a segunda corrige.
 */
export function inicioDoDiaLocal(dia: string, fuso: string): Date {
  const [a, m, d] = dia.split("-").map(Number);
  const meiaNoiteComoUtc = Date.UTC(a, m - 1, d);
  let estimativa = meiaNoiteComoUtc -
    deslocamentoEmMinutos(new Date(meiaNoiteComoUtc + 12 * 3_600_000), fuso) * 60_000;
  estimativa = meiaNoiteComoUtc -
    deslocamentoEmMinutos(new Date(estimativa), fuso) * 60_000;
  return new Date(estimativa);
}

/** O intervalo UTC [início, fim) do dia local que contém o instante. */
export function janelaDoDiaLocal(instante: Date, fuso: string): { inicio: Date; fim: Date } {
  const hoje = diaLocal(instante, fuso);
  return {
    inicio: inicioDoDiaLocal(hoje, fuso),
    fim: inicioDoDiaLocal(diaSeguinte(hoje), fuso),
  };
}
