import { Check, Gift } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { PrecoDaLp } from "@/config/lp-mercados";
import { LpBotaoCta, LpEtiqueta } from "./LpComum";

/**
 * O que o Essencial inclui. Os mesmos itens da /futebol/assinar, que é a tela
 * do checkout: a LP não pode vender mais do que o plano entrega.
 */
const INCLUI = ["pickDeValor", "score", "competicoes", "alertas", "betinho"] as const;

/**
 * ⚠️ O "Guia prático dos 10 filtros" ainda não existe (já era pendência da LP
 * antiga). A página não pode prometer um bônus que não entrega: o bloco fica
 * pronto, nos dois idiomas, e só aparece quando o guia existir.
 */
export const BONUS_GUIA_PRONTO = false;

/**
 * O card do preço (#599): o Essencial, a promoção de lançamento do mercado, o
 * que inclui, o CTA e o texto legal de autorização da cobrança COLADO no botão.
 */
export function LpPreco({ preco, onCta }: { preco: PrecoDaLp; onCta: () => void }) {
  const { t } = useTranslation("lp");

  return (
    <section className="py-20 sm:py-28" aria-labelledby="lp-preco-titulo">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 text-center">
        <LpEtiqueta>{t("preco.eyebrow")}</LpEtiqueta>
        <h2 id="lp-preco-titulo" className="lp-titulo text-forest text-[40px] sm:text-[60px] mt-4 text-balance">
          <Trans t={t} i18nKey="preco.titulo" components={[<span className="italic text-amber-2" key="d" />]} />
        </h2>

        <div
          className="relative mx-auto mt-12 max-w-[560px] rounded-[24px] p-[2px]"
          style={{ background: "linear-gradient(160deg, var(--amber), var(--line) 45%, var(--line))" }}
        >
          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-forest px-3.5 py-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-amber whitespace-nowrap">
            {t("preco.selo")}
          </span>
          <div
            className="rounded-[22px] p-6 sm:p-8 text-left shadow-xl"
            style={{ background: "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(212,160,23,.13), transparent 70%), #fffdf8" }}
            data-testid="lp-preco"
          >
            <div className="text-[13px] uppercase tracking-[0.14em] text-ink-3">{t("preco.plano")}</div>

            {preco.preco && (
              <>
                {preco.cheio && preco.promocao && (
                  <p className="mt-3 text-[14px] text-ink-2">
                    <s className="text-ink-3">{preco.cheio}</s>
                    <span className="ml-2 inline-block rounded-full bg-amber/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-2">
                      {t("hero.promo.tempoLimitado")}
                    </span>
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
                  <span className="lp-titulo text-forest text-[56px] sm:text-[68px]">{preco.preco}</span>
                  <span className="text-ink-2">{t("preco.porMes")}</span>
                </div>
                {preco.comIva && <p className="text-[13px] text-ink-3">{t("hero.iva")}</p>}
              </>
            )}

            <ul className="my-6">
              {INCLUI.map((item) => (
                <li key={item} className="flex gap-2.5 border-b border-line py-2.5 text-[14.5px]">
                  <Check className="h-4 w-4 mt-0.5 shrink-0 text-amber-2" strokeWidth={3} />
                  {t(`preco.inclui.${item}`)}
                </li>
              ))}
            </ul>

            {BONUS_GUIA_PRONTO && (
              <div className="mb-6 flex gap-3 rounded-rebrand-md border border-amber/40 bg-amber/10 p-4">
                <Gift className="h-5 w-5 shrink-0 text-amber-2" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-2">{t("preco.bonus.rotulo")}</div>
                  <b className="text-ink">{t("preco.bonus.titulo")}</b>
                  <p className="text-[13.5px] text-ink-2">{t("preco.bonus.texto")}</p>
                </div>
              </div>
            )}

            <LpBotaoCta onClick={onCta} larguraTotal>
              {t("hero.cta")}
            </LpBotaoCta>
            <p className="mt-3.5 text-[12px] text-ink-3 leading-snug" data-testid="lp-legal">
              {preco.preco ? t("preco.legal", { preco: preco.preco }) : t("preco.legalSemPreco")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
