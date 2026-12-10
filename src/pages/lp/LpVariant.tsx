import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { usePostHog } from "@posthog/react";
import { Seo } from "@/components/Seo";
import NotFound from "@/pages/NotFound";
import AnalyticsNav from "@/components/AnalyticsNav";
import { LpHero } from "@/components/lp/LpHero";
import { LpStickyCta } from "@/components/lp/LpStickyCta";
import { LpComoFuncionaTeste } from "@/components/lp/LpComoFuncionaTeste";
import { LpPreco } from "@/components/lp/LpPreco";
import { LpNumeros, LpProduto, LpProva, LpQuemEstaPorTras } from "@/components/lp/LpSecoesDeProduto";
import { LpFaq } from "@/components/lp/LpFaq";
import { faqJsonLd, perguntasDaLp } from "@/components/lp/lp-faq";
import { LpFechamento } from "@/components/lp/LpFechamento";
import "@/components/lp/lp-fonte.css";
import { IDIOMA_DO_MERCADO, precoDaLp } from "@/config/lp-mercados";
import { abrirNoIdioma } from "@/i18n/init";
import { findVariant, type LpVariant as LpVariantConfig } from "./variants";
import { useAuth } from "@/hooks/use-auth";
import { destinoDoCheckoutDaLp, hrefDoCheckoutDaLp, PAIS_DO_MERCADO } from "@/lib/checkout-da-lp";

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
  const { user } = useAuth();
  const marcosVistos = useRef<Set<number>>(new Set());
  const preco = precoDaLp(variant.mercado);
  const perguntas = perguntasDaLp(t, variant.mercado, preco);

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
   * Checkout do Essencial com 3 dias de teste, na moeda do mercado (#598).
   *
   * Sem conta, passa antes pelo cadastro, que já abre com o país do mercado
   * marcado; logado, vai direto. Quem abre o checkout é a /futebol/assinar,
   * pelo `?lp=`: ela é a única que sabe se a conta ainda tem direito ao teste.
   * O onboarding vem DEPOIS do pagamento (`checkout-da-lp`).
   */
  const onCta = (posicao: string) => {
    posthog?.capture("lp_cta_click", { ...marcas, posicao, logado: !!user });
    if (user) {
      navigate(hrefDoCheckoutDaLp(variant.slug));
      return;
    }
    navigate("/auth", {
      state: { from: destinoDoCheckoutDaLp(variant.slug), pais: PAIS_DO_MERCADO[variant.mercado] },
    });
  };

  /** "Ver um exemplo sem cadastro": o quadro do futebol, que abre sem conta. */
  const onExemplo = () => {
    posthog?.capture("lp_exemplo_click", marcas);
    navigate("/futebol");
  };

  return (
    <div className="theme-bolao min-h-screen bg-canvas text-ink overflow-x-hidden">
      <Seo noindex title={t("seo.titulo")} description={t("seo.descricao")} jsonLd={faqJsonLd(perguntas)} />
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
      <LpNumeros />
      <LpProduto />
      <LpComoFuncionaTeste preco={preco} onCta={() => onCta("teste")} />
      <LpProva />
      <LpQuemEstaPorTras />
      <LpPreco preco={preco} onCta={() => onCta("preco")} />
      <LpFaq perguntas={perguntas} />
      <LpFechamento preco={preco} onCta={() => onCta("fechamento")} />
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
