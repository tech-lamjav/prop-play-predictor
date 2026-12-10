import { Trans, useTranslation } from "react-i18next";
import type { PrecoDaLp } from "@/config/lp-mercados";
import { LpBotaoCta } from "./LpComum";

/** O fechamento (#599): a bola no gramado, o último CTA e a marca grande. */
export function LpFechamento({ preco, onCta }: { preco: PrecoDaLp; onCta: () => void }) {
  const { t } = useTranslation("lp");

  return (
    <section className="relative overflow-hidden bg-forest-deep pt-28 sm:pt-36 text-center text-white" aria-labelledby="lp-fim-titulo">
      <img
        src="/lp/bola-no-gramado.jpg"
        alt={t("fechamento.fotoAlt")}
        width={1800}
        height={772}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-[30%_60%]"
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, rgba(5,31,18,.85) 0%, rgba(5,31,18,.4) 45%, rgba(5,31,18,.9) 100%)" }}
      />
      <div className="relative max-w-[1180px] mx-auto px-4 sm:px-6">
        <h2 id="lp-fim-titulo" className="lp-titulo text-[40px] sm:text-[64px] text-balance">
          <Trans t={t} i18nKey="fechamento.titulo" components={[<span className="italic text-amber" key="d" />]} />
        </h2>
        <div className="mt-7 flex justify-center">
          <LpBotaoCta onClick={onCta}>{t("hero.cta")}</LpBotaoCta>
        </div>
        {preco.preco && (
          <p className="mt-3.5 text-[13px] text-white/65">{t("sticky.microcopy", { preco: preco.preco })}</p>
        )}
        <div
          aria-hidden
          className="lp-titulo mt-24 sm:mt-36 whitespace-nowrap text-[14vw] lg:text-[200px] leading-[0.8] text-transparent bg-clip-text"
          style={{ backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.25), rgba(255,255,255,0) 85%)" }}
        >
          {t("fechamento.marca")}
        </div>
      </div>
    </section>
  );
}
