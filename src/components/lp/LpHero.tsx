import { ArrowRight, Lock, Check, Zap } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { PrecoDaLp } from "@/config/lp-mercados";
import type { Headline } from "@/pages/lp/variants";

/**
 * O hero da landing de anúncio (#596), no visual aprovado em 08/12/2026 (spec
 * #595): texto à esquerda no creme da marca, foto do estádio à direita com um
 * card de oportunidade por cima.
 *
 * ⚠️ AS CONDIÇÕES DO TESTE FICAM COLADAS NO BOTÃO, e é a decisão central desta
 * página. Desde o #573 o teste pede cartão, e a pessoa só coloca o cartão se
 * souber, ANTES do clique, o plano, o preço depois do teste, que será avisada
 * no Telegram e como cancela. Escondido num FAQ lá embaixo, isso vira armadilha.
 *
 * O card sobre a foto é DADO DE EXEMPLO e diz isso nele mesmo: os times são
 * "Time A × Time B" de propósito, para ninguém ler como palpite do dia.
 */
export function LpHero({
  headline,
  preco,
  onCta,
  onExemplo,
}: {
  headline: Headline;
  preco: PrecoDaLp;
  onCta: () => void;
  onExemplo: () => void;
}) {
  const { t } = useTranslation("lp");

  return (
    <header className="relative overflow-hidden pt-10 sm:pt-14">
      {/* Grade sutil e um brilho verde no canto: dão profundidade ao creme sem
          competir com a foto. Somem para baixo. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 40% 40% at 0% 0%, rgba(15,82,56,.11), transparent 60%)," +
            "repeating-linear-gradient(90deg, rgba(10,61,46,.045) 0 1px, transparent 1px 80px)," +
            "repeating-linear-gradient(0deg, rgba(10,61,46,.045) 0 1px, transparent 1px 80px)",
          WebkitMaskImage: "linear-gradient(180deg, #000 50%, transparent)",
          maskImage: "linear-gradient(180deg, #000 50%, transparent)",
        }}
      />

      <div className="relative max-w-[1180px] mx-auto px-4 sm:px-6 grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 pl-1.5 text-[12.5px] text-ink-2 shadow-sm">
            <b className="rounded-full bg-forest px-2 py-0.5 text-[11px] font-bold text-white">
              {t("hero.seloNovo")}
            </b>
            {t("hero.selo")}
          </span>

          <h1 className="lp-titulo text-forest text-[46px] sm:text-[64px] lg:text-[80px] mt-5 mb-5 text-balance">
            <Trans
              t={t}
              i18nKey={`headlines.${headline}.titulo`}
              components={[<span className="italic text-amber-2" key="destaque" />]}
            />
            <span className="lp-barra" aria-hidden />
          </h1>

          <p className="text-[17px] sm:text-[18px] text-ink-2 leading-relaxed max-w-[560px]">
            {t(`headlines.${headline}.subtitulo`)}
          </p>

          {preco.preco && preco.cheio && preco.promocao && (
            <p className="mt-5 text-[15px] text-ink" data-testid="lp-promo">
              <Trans
                t={t}
                i18nKey="hero.promo.dePor"
                values={{ cheio: preco.cheio, preco: preco.preco }}
                components={[<s className="text-ink-3" key="cheio" />]}
              />
              <span className="ml-2 inline-block rounded-full bg-amber/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-2">
                {preco.promocao.tipo === "tempoLimitado"
                  ? t("hero.promo.tempoLimitado")
                  : t("hero.promo.ate", { data: preco.promocao.data })}
              </span>
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onCta}
              className="lp-corte inline-flex items-center gap-2 h-[52px] pl-6 pr-8 bg-amber text-forest-deep hover:bg-amber-2 hover:text-white font-bold text-[15.5px] shadow-md transition-colors"
            >
              {t("hero.cta")}
              <ArrowRight className="h-5 w-5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onExemplo}
              className="inline-flex items-center h-[52px] px-5 rounded-rebrand-md border border-line-2 bg-white text-ink font-semibold text-[14.5px] hover:border-forest/40 transition-colors"
            >
              {t("hero.exemplo")}
            </button>
          </div>

          {/* As condições do teste, coladas no botão. */}
          <p className="mt-3.5 text-[13px] text-ink-3 leading-snug" data-testid="lp-condicoes">
            <b className="font-semibold text-ink-2">{t("hero.plano")}</b>
            {preco.preco && (
              <>
                {" · "}
                {t("hero.depois", { preco: preco.preco })}
                {preco.comIva && `, ${t("hero.iva")}`}
              </>
            )}
            {" · "}
            {t("hero.aviso")}
            {" · "}
            {t("hero.cancelar")}
          </p>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-ink-2">
            <li className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-forest-2" /> {t("hero.confianca.stripe")}
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-forest-2" strokeWidth={3} /> {t("hero.confianca.semPromessa")}
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-forest-2" strokeWidth={3} /> {t("hero.confianca.naoSomos")}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="rounded border border-forest-2/40 px-1 text-[10.5px] font-bold text-forest-2">18+</span>
              {t("hero.confianca.idade")}
            </li>
          </ul>
        </div>

        {/* A foto, com o corte inclinado à esquerda no computador e no topo no
            celular. No celular entra a versão vertical da mesma cena. */}
        <div
          className="relative -mx-4 sm:-mx-6 lg:mx-0 h-[440px] sm:h-[520px] lg:h-[600px] overflow-hidden lg:rounded-r-[26px] [clip-path:polygon(0_5%,100%_0,100%_100%,0_100%)] lg:[clip-path:polygon(9%_0,100%_0,100%_100%,0_100%)]"
        >
          <picture>
            <source media="(max-width: 1023px)" srcSet="/lp/estadio-vertical.jpg" width={720} height={1280} />
            <img
              src="/lp/estadio-horizontal.jpg"
              alt={t("hero.fotoAlt")}
              width={1600}
              height={900}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[70%_50%]"
            />
          </picture>
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(200deg, rgba(212,160,23,.14), transparent 40%), linear-gradient(0deg, rgba(5,31,18,.8), transparent 45%)",
            }}
          />

          <span className="absolute left-4 lg:left-[14%] top-8 lg:top-6 z-10 rounded-full border border-amber/40 bg-forest-deep/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber">
            {t("hero.card.exemplo")}
          </span>

          <div className="absolute right-4 top-6 z-10 hidden sm:flex items-center gap-2.5 rounded-2xl border border-white bg-white/95 px-3.5 py-2.5 text-[12.5px] shadow-xl">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-amber">
              <Zap className="h-4 w-4 fill-current" strokeWidth={0} />
            </span>
            <span>
              <b className="block text-ink">{t("hero.card.alerta")}</b>
              <span className="text-ink-3">{t("hero.card.alertaQuando")}</span>
            </span>
          </div>

          <div className="absolute bottom-6 left-4 right-4 lg:left-[15%] z-10 grid grid-cols-[1fr_auto] items-center gap-4 rounded-2xl border border-white bg-white/95 px-4 py-3.5 shadow-xl">
            <div className="min-w-0">
              <small className="block text-[10px] uppercase tracking-[0.14em] text-ink-3 truncate">
                {t("hero.card.leitura")}
              </small>
              <b className="text-[15px] text-forest">{t("hero.card.pick")}</b>
              <div className="mt-1 flex flex-wrap gap-x-3.5 text-[12.5px] text-ink-2">
                <span>
                  {t("hero.card.chance")} <b className="text-ink">58%</b>
                </span>
                <span>
                  {t("hero.card.odd")} <b className="text-ink">1.95</b>
                </span>
                <span>
                  {t("hero.card.filtros")} <b className="text-ink">8/10</b>
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="lp-titulo block text-[44px] leading-none text-amber-2">71</span>
              <small className="text-[10px] uppercase tracking-[0.1em] text-ink-3">{t("hero.card.score")}</small>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
