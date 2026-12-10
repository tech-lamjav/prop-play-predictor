// ============================================================
// planos-jsonld.ts — o JSON-LD da página de planos em cada idioma (#635).
//
// Em português, os preços em real que a tela mostra (mensal e anual).
// Em espanhol, os preços em peso da MESMA configuração que a tela usa para a
// conta colombiana (src/config/precos-em-peso.ts). Plano sem preço em peso
// configurado sai do JSON-LD em espanhol: o espanhol nunca declara real, e
// nunca declara um preço que o checkout não cobra. O anual não existe em peso.
// ============================================================

import type { Idioma } from "@/i18n/idiomas";

export type PlanoPago = "entrada" | "essencial" | "completo";

/** O preço em real de um plano, já no formato do schema ("39.90"). */
export type PrecoEmReal = { mensal: string; anual: string | null };

type Copy = {
  gratis: { nome: string; descricao: string };
  nomes: Record<PlanoPago, string>;
  descricoes: Record<PlanoPago, string>;
  mensal: string;
  anual: string;
};

const COPY: Record<Idioma, Copy> = {
  pt: {
    gratis: {
      nome: "Smart Betting Grátis",
      descricao:
        "Porta de entrada do ecossistema: registre apostas com o Betinho e acompanhe o futebol com limites do plano grátis.",
    },
    nomes: { entrada: "Entrada", essencial: "Essencial", completo: "Completo" },
    descricoes: {
      entrada:
        "Betinho ilimitado no Telegram: registra e liquida suas apostas e manda o resumo semanal da banca. Sem as análises de futebol e NBA.",
      essencial: "Futebol completo (Brasileirão e Copa) + Betinho ilimitado. Teste grátis de 3 dias.",
      completo: "Tudo do Essencial + análise NBA completa (prop bets e Análise 360). Teste grátis de 3 dias.",
    },
    mensal: "Mensal",
    anual: "Anual",
  },
  es: {
    gratis: {
      nome: "Smart Betting Gratis",
      descricao:
        "La puerta de entrada: registra tus apuestas con Betinho y sigue el fútbol con los límites del plan gratis.",
    },
    nomes: { entrada: "Entrada", essencial: "Esencial", completo: "Completo" },
    descricoes: {
      entrada:
        "Betinho ilimitado en Telegram: registra y liquida tus apuestas y envía el resumen semanal del bankroll. Sin los análisis de fútbol y NBA.",
      essencial: "Fútbol completo + Betinho ilimitado. Prueba gratis de 3 días.",
      completo: "Todo lo del Esencial + análisis NBA completo (prop bets y Análisis 360). Prueba gratis de 3 días.",
    },
    mensal: "Mensual",
    anual: "Anual",
  },
};

export type OfertaLd = { "@type": "Offer"; name?: string; price: string; priceCurrency: string; url: string };
export type ProdutoLd = {
  "@type": "Product";
  name: string;
  description: string;
  brand: { "@type": "Brand"; name: string };
  offers: OfertaLd | OfertaLd[];
};

const PLANOS: PlanoPago[] = ["entrada", "essencial", "completo"];

export function planosJsonLd({
  idioma,
  url,
  precosEmReal,
  precosEmPeso,
}: {
  idioma: Idioma;
  /** URL absoluta da página de planos NO idioma (/planos ou /es/planos). */
  url: string;
  precosEmReal: Record<PlanoPago, PrecoEmReal>;
  /** Preço mensal em peso por plano; nulo ou ausente = não configurado. */
  precosEmPeso: Partial<Record<string, number | null>>;
}) {
  const copy = COPY[idioma];
  const produto = (nome: string, description: string, offers: OfertaLd | OfertaLd[]): ProdutoLd => ({
    "@type": "Product",
    name: nome,
    description,
    brand: { "@type": "Brand", name: "Smart Betting" },
    offers,
  });
  const oferta = (price: string, priceCurrency: string, name?: string): OfertaLd => ({
    "@type": "Offer",
    ...(name ? { name } : {}),
    price,
    priceCurrency,
    url,
  });

  const moeda = idioma === "es" ? "COP" : "BRL";
  const gratis = produto(copy.gratis.nome, copy.gratis.descricao, oferta("0", moeda));

  const pagos: ProdutoLd[] =
    idioma === "es"
      ? PLANOS.flatMap((plano) => {
          const valor = precosEmPeso[plano];
          if (!valor || !Number.isFinite(valor) || valor <= 0) return [];
          return [
            produto(
              `Smart Betting ${copy.nomes[plano]}`,
              copy.descricoes[plano],
              [oferta(String(Math.round(valor)), "COP", copy.mensal)],
            ),
          ];
        })
      : PLANOS.map((plano) =>
          produto(`Smart Betting ${copy.nomes[plano]}`, copy.descricoes[plano], [
            oferta(precosEmReal[plano].mensal, "BRL", copy.mensal),
            ...(precosEmReal[plano].anual ? [oferta(precosEmReal[plano].anual!, "BRL", copy.anual)] : []),
          ]),
        );

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    ...(idioma === "es" ? { inLanguage: "es" } : {}),
    itemListElement: [gratis, ...pagos],
  };
}
