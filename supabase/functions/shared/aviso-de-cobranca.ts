/**
 * Os avisos de cobrança do teste com cartão (#578, #579).
 *
 * ============================================================================
 * Dois avisos, uma régua
 * ============================================================================
 *   · `amanha` — 24h antes da primeira cobrança do teste: o valor, o dia e como
 *     cancelar. Decisão de 05/12/2026: quem testa com cartão precisa saber,
 *     antes, que vai ser cobrado.
 *   · `falhou` — a cobrança não passou (no fim do teste ou numa renovação): o
 *     acesso já caiu pelo `past_due`, e a mensagem leva para trocar o cartão.
 *
 * São avisos de SERVIÇO, e não de venda: não respeitam `/ofertas` nem o
 * silêncio geral. Quem vai ser cobrado tem de saber, mesmo tendo pedido para
 * não receber oferta. Só o bloqueio do bot impede o envio, porque ali o
 * Telegram recusa de qualquer jeito.
 *
 * O IDIOMA sai da MOEDA: peso colombiano fala espanhol, real fala português.
 * É o mesmo corte que o checkout usa para decidir a moeda (país declarado),
 * então os dois nunca discordam — e não depende de uma coluna de idioma que o
 * banco não tem.
 *
 * Sem rede, sem ambiente: entra o dado, sai o texto.
 */
import { esc } from "./format.ts";

export type Idioma = "pt" | "es";
export type TipoDeAviso = "amanha" | "falhou";

export function idiomaDaMoeda(moeda: string | null | undefined): Idioma {
  return (moeda ?? "").trim().toLowerCase() === "cop" ? "es" : "pt";
}

/**
 * O valor no formato de quem lê. O Stripe manda em unidade menor (centavos),
 * inclusive no peso — que é moeda de duas casas para o Stripe, mesmo sem
 * centavo na prática. Nulo com dado ilegível: sem valor, a frase não promete
 * número nenhum.
 */
export function valorEmTexto(
  unidadeMenor: number | null | undefined,
  moeda: string | null | undefined,
): string | null {
  if (typeof unidadeMenor !== "number" || !Number.isFinite(unidadeMenor) || unidadeMenor <= 0) {
    return null;
  }
  const m = (moeda ?? "").trim().toUpperCase();
  if (m === "COP") {
    const pesos = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(unidadeMenor / 100);
    return `COP ${pesos}`;
  }
  if (m === "BRL") {
    return `R$ ${
      new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(unidadeMenor / 100)
    }`;
  }
  return null;
}

/** "08/12", no fuso de quem lê: Brasília para real, Bogotá para peso. */
export function diaEmTexto(iso: string | null | undefined, idioma: Idioma): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Montado pelas partes, e não com `format`: o ICU do `es-CO` ignora o
  // `2-digit` do dia e devolve "8/12". Dia e mês com dois dígitos é a forma
  // que se lê igual nos dois países.
  const partes = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    timeZone: idioma === "es" ? "America/Bogota" : "America/Sao_Paulo",
  }).formatToParts(d);
  const dia = partes.find((p) => p.type === "day")?.value;
  const mes = partes.find((p) => p.type === "month")?.value;
  return dia && mes ? `${dia}/${mes}` : null;
}

export type Aviso = {
  tipo: TipoDeAviso;
  idioma: Idioma;
  nome: string | null;
  valor: string | null;
  /** Só no `amanha`: o dia da cobrança. */
  dia?: string | null;
};

const TEXTOS = {
  pt: {
    amanhaTitulo: (n: string) => `💳 <b>${n}, seu teste grátis está acabando.</b>`,
    amanhaCorpo: (valor: string | null, dia: string | null) =>
      `${dia ? `No dia ${dia}` : "Em breve"} vem a primeira cobrança${valor ? ` de ${valor}` : ""} no cartão que você cadastrou, e a assinatura segue ativa.`,
    amanhaCancelar: "Não quer continuar? Cancele antes dessa data e nada é cobrado.",
    falhouTitulo: (n: string) => `⚠️ <b>${n}, não conseguimos cobrar seu cartão.</b>`,
    falhouCorpo: (valor: string | null) =>
      `A cobrança${valor ? ` de ${valor}` : ""} não passou, e o acesso ao Premium ficou pausado.`,
    falhouAcao: "Atualize o cartão para voltar. A gente tenta de novo nos próximos dias.",
    botaoAmanha: "Gerenciar assinatura",
    botaoFalhou: "Atualizar cartão",
    semNome: "Oi",
  },
  es: {
    amanhaTitulo: (n: string) => `💳 <b>${n}, tu prueba gratis está terminando.</b>`,
    amanhaCorpo: (valor: string | null, dia: string | null) =>
      `${dia ? `El ${dia}` : "Pronto"} llega el primer cobro${valor ? ` de ${valor}` : ""} en la tarjeta que registraste, y la suscripción sigue activa.`,
    amanhaCancelar: "¿No quieres seguir? Cancela antes de esa fecha y no se cobra nada.",
    falhouTitulo: (n: string) => `⚠️ <b>${n}, no pudimos cobrar tu tarjeta.</b>`,
    falhouCorpo: (valor: string | null) =>
      `El cobro${valor ? ` de ${valor}` : ""} no pasó, y el acceso a Premium quedó en pausa.`,
    falhouAcao: "Actualiza la tarjeta para volver. Lo intentamos de nuevo en los próximos días.",
    botaoAmanha: "Administrar suscripción",
    botaoFalhou: "Actualizar tarjeta",
    semNome: "Hola",
  },
} as const;

/** O texto da DM, em HTML do Telegram. O nome é escapado: vem do cadastro. */
export function mensagemDoAviso(a: Aviso): string {
  const t = TEXTOS[a.idioma];
  const nome = esc(a.nome?.trim() || t.semNome);
  if (a.tipo === "amanha") {
    return [t.amanhaTitulo(nome), "", t.amanhaCorpo(a.valor, a.dia ?? null), "", t.amanhaCancelar].join("\n");
  }
  return [t.falhouTitulo(nome), "", t.falhouCorpo(a.valor), "", t.falhouAcao].join("\n");
}

export function rotuloDoBotao(tipo: TipoDeAviso, idioma: Idioma): string {
  return tipo === "amanha" ? TEXTOS[idioma].botaoAmanha : TEXTOS[idioma].botaoFalhou;
}

/**
 * Se uma fatura recusada vira aviso, e com que chave.
 *
 * Só fatura de ASSINATURA com valor a pagar: a do início do teste é zero e não
 * falha; a do bolão é pagamento único e a pessoa está na tela quando falha.
 *
 * A chave é a fatura: o Stripe retenta a mesma fatura algumas vezes e manda
 * `invoice.payment_failed` a cada tentativa, e a pessoa recebe UM aviso por
 * fatura, não um por tentativa.
 */
export function avisoDaFaturaRecusada(fatura: unknown):
  | { aplica: true; chave: string; moeda: string; valorEmUnidadeMenor: number }
  | { aplica: false; motivo: string } {
  const f = fatura as {
    id?: string | null;
    amount_due?: number | null;
    currency?: string | null;
    subscription?: unknown;
    billing_reason?: string | null;
    parent?: { subscription_details?: unknown } | null;
  };
  if (!f?.id) return { aplica: false, motivo: "fatura sem id" };
  const deAssinatura = !!f.subscription || !!f.parent?.subscription_details ||
    (f.billing_reason ?? "").startsWith("subscription");
  if (!deAssinatura) return { aplica: false, motivo: "nao e de assinatura" };
  if (typeof f.amount_due !== "number" || f.amount_due <= 0) {
    return { aplica: false, motivo: "sem valor a pagar" };
  }
  return {
    aplica: true,
    chave: `falhou:${f.id}`,
    moeda: (f.currency ?? "brl").toLowerCase(),
    valorEmUnidadeMenor: f.amount_due,
  };
}

/**
 * Se a assinatura, lida AGORA no Stripe, ainda pede o aviso de 24h antes.
 *
 * O banco diz quem está para ser cobrado, mas pode estar atrasado: a pessoa
 * pode ter cancelado há um minuto e o webhook ainda não ter chegado. Avisar de
 * uma cobrança que não vem é pior que não avisar, então a palavra final é do
 * Stripe, no instante do envio.
 */
export function cobrancaDoTesteAindaVem(assinatura: unknown): boolean {
  const a = assinatura as {
    status?: string | null;
    cancel_at_period_end?: boolean | null;
    cancel_at?: number | null;
    trial_end?: number | null;
  };
  if (a?.status !== "trialing") return false;
  if (a.cancel_at_period_end === true) return false;
  if (typeof a.cancel_at === "number" && a.cancel_at > 0) return false;
  return typeof a.trial_end === "number" && a.trial_end > 0;
}

/**
 * O valor da primeira cobrança de uma assinatura: soma dos itens, em unidade
 * menor, e a moeda. Nulo com item ilegível — sem valor a frase não diz número.
 *
 * ⚠️ Não inclui o IVA quando ele é por alíquota no item: no peso o preço já é
 * cadastrado com o IVA DENTRO (#572), então o `unit_amount` é o que se paga.
 */
export function valorDaAssinatura(assinatura: unknown): { unidadeMenor: number; moeda: string } | null {
  const a = assinatura as {
    currency?: string | null;
    items?: { data?: { quantity?: number | null; price?: { unit_amount?: number | null; currency?: string | null } }[] };
  };
  const itens = a?.items?.data ?? [];
  if (itens.length === 0) return null;
  let total = 0;
  for (const it of itens) {
    const unit = it?.price?.unit_amount;
    if (typeof unit !== "number" || !Number.isFinite(unit)) return null;
    total += unit * (it.quantity ?? 1);
  }
  const moeda = (a.currency ?? itens[0]?.price?.currency ?? "").toLowerCase();
  if (!moeda || total <= 0) return null;
  return { unidadeMenor: total, moeda };
}
