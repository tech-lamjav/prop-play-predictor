import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { usePostHog } from "@posthog/react";
import { Seo } from "@/components/Seo";
import NotFound from "@/pages/NotFound";
import AnalyticsNav from "@/components/AnalyticsNav";
import { LpHero } from "@/components/lp/LpHero";
import { LpStickyCta } from "@/components/lp/LpStickyCta";
import "@/components/lp/lp-fonte.css";
import { IDIOMA_DO_MERCADO, precoDaLp } from "@/config/lp-mercados";
import { abrirNoIdioma } from "@/i18n/init";
import { findVariant, type LpVariant as LpVariantConfig } from "./variants";
import { onboardingFrom, ONBOARDING_SRC_LP_FUTEBOL } from "@/utils/onboarding-return";

// ============================================================
// Página única que renderiza qualquer LP de anúncio (/lp/:slug), #596.
//
// O slug diz o MERCADO (idioma de abertura e moeda) e a HEADLINE (o eixo do
// teste A/B). A copy vem do catálogo `lp`; o preço, da configuração de
// mercados. Aqui só resolve o slug, abre no idioma do mercado, dispara os
// eventos e monta.
//
// Todas as LPs são noindex: são páginas de tráfego pago e não podem competir
// com a /futebol/comecar na busca.
// ============================================================

const MARCOS_SCROLL = [25, 50, 75, 100];

function LpConteudo({ variant }: { variant: LpVariantConfig }) {
  const { t } = useTranslation("lp");
  const navigate = useNavigate();
  const posthog = usePostHog();
  const marcosVistos = useRef<Set<number>>(new Set());
  const preco = precoDaLp(variant.mercado);

  // O mercado sugere o idioma; quem já escolheu um no seletor continua nele.
  useEffect(() => {
    void abrirNoIdioma(IDIOMA_DO_MERCADO[variant.mercado]);
  }, [variant.mercado]);

  // As propriedades de todo evento desta LP: qual URL, de que mercado e com
  // qual headline. É o que separa o A do B na leitura do funil.
  const marcas = { slug: variant.slug, mercado: variant.mercado, headline: variant.headline };

  useEffect(() => {
    posthog?.capture("lp_view", { slug: variant.slug, mercado: variant.mercado, headline: variant.headline });
  }, [posthog, variant]);

  // Profundidade de rolagem: cada marco dispara uma vez só por carregamento
  useEffect(() => {
    if (!posthog) return;
    const onScroll = () => {
      const altura = document.documentElement.scrollHeight - window.innerHeight;
      if (altura <= 0) return;
      const pct = (window.scrollY / altura) * 100;
      for (const marco of MARCOS_SCROLL) {
        if (pct >= marco && !marcosVistos.current.has(marco)) {
          marcosVistos.current.add(marco);
          posthog.capture("lp_scroll_depth", {
            slug: variant.slug,
            mercado: variant.mercado,
            headline: variant.headline,
            marco,
          });
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [posthog, variant]);

  /**
   * Cadastro, e depois o checkout do teste de 3 dias (#577). Desde o #573 o
   * teste é do Stripe, com cartão: abrir o produto não libera mais nada, então
   * o destino de quem clicou num CTA de teste grátis é a página que começa o
   * teste, e não o produto com cadeado.
   *
   * O caminho até lá passa pelo onboarding. Antes ia direto para `/futebol`, e
   * o efeito colateral era que ninguém vindo destas LPs conectava o Telegram —
   * ou seja, a turma de tráfego pago nunca recebia alerta de oportunidade.
   *
   * A moeda do checkout pelo mercado da LP é o #598.
   */
  const onCta = (posicao: string) => {
    posthog?.capture("lp_cta_click", { ...marcas, posicao });
    navigate("/auth", {
      state: { from: onboardingFrom(ONBOARDING_SRC_LP_FUTEBOL, "/futebol/assinar") },
    });
  };

  /** "Ver um exemplo sem cadastro": o quadro do futebol, que abre sem conta. */
  const onExemplo = () => {
    posthog?.capture("lp_exemplo_click", marcas);
    navigate("/futebol");
  };

  return (
    <div className="theme-bolao min-h-screen bg-canvas text-ink overflow-x-hidden">
      <Seo noindex title={t("seo.titulo")} description={t("seo.descricao")} />
      {/* Cabeçalho da plataforma, o mesmo do resto do app. O rodapé vem do
          App.tsx e já entra em todas as rotas.
          Sem a tab bar do mobile: no celular o rodapé da viewport é do CTA, e
          duas barras fixas brigariam pelo mesmo espaço do polegar.
          Sem o "Assinar": ele levava ao /planos, que tem outros planos e
          preços, e abria uma saída no meio da oferta. */}
      <AnalyticsNav variant="rebrand" semTabBar semSecoes semAssinar />
      <LpHero
        headline={variant.headline}
        preco={preco}
        onCta={() => onCta("hero")}
        onExemplo={onExemplo}
      />
      <LpStickyCta
        label={t("hero.cta")}
        microcopy={preco.preco ? t("sticky.microcopy", { preco: preco.preco }) : ""}
        onCta={() => onCta("sticky")}
      />
    </div>
  );
}

export default function LpVariant() {
  const { slug } = useParams();
  const variant = findVariant(slug);
  if (!variant) return <NotFound />;
  // key remonta o conteúdo (e redispara o lp_view) ao trocar de LP
  return <LpConteudo key={variant.slug} variant={variant} />;
}
