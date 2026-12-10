import { useTranslation } from "react-i18next";
import type { PerguntaDaLp } from "./lp-faq";
import { LpEtiqueta } from "./LpComum";

/** O FAQ de cobrança numerado (#599): tudo o que se pergunta antes do cartão. */
export function LpFaq({ perguntas }: { perguntas: PerguntaDaLp[] }) {
  const { t } = useTranslation("lp");

  return (
    <section className="pb-20 sm:pb-28" aria-labelledby="lp-faq-titulo">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 text-center">
        <LpEtiqueta>{t("faq.eyebrow")}</LpEtiqueta>
        <h2 id="lp-faq-titulo" className="lp-titulo text-forest text-[40px] sm:text-[60px] mt-4 text-balance">
          {t("faq.titulo")}
        </h2>
        <div className="mx-auto mt-10 flex max-w-[760px] flex-col gap-2.5 text-left">
          {perguntas.map(({ pergunta, resposta }, i) => (
            <details
              key={pergunta}
              open={i === 0}
              className="group overflow-hidden rounded-2xl border border-line bg-white open:border-forest-2 open:shadow-md"
            >
              <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span className="font-mono text-[12px] text-amber-2" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="flex-1">{pergunta}</span>
                <span aria-hidden className="text-[20px] text-ink-3 group-open:hidden">+</span>
                <span aria-hidden className="hidden text-[20px] text-forest-2 group-open:inline">−</span>
              </summary>
              <p className="px-5 pb-4 sm:pl-[54px] text-[14.5px] text-ink-2">{resposta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
