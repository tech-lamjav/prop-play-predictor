import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BILHETE_REAL } from "./lp-provas";

/** A data no idioma ativo, sem depender do fuso de quem lê. */
function dataCurta(iso: string, idioma: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(idioma, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(a, m - 1, d)),
  );
}

/**
 * Uma oportunidade real já liquidada (#600), como bilhete: os campos que
 * estavam no mart no dia, incluindo o Score da época. A ressalva fica na seção.
 */
export function LpBilheteReal() {
  const { t, i18n } = useTranslation("lp");
  const b = BILHETE_REAL;
  const numero = (v: number, casas: number) =>
    new Intl.NumberFormat(i18n.language, { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v);

  return (
    <div
      className="relative -rotate-[1.5deg] rounded-[20px] border border-line bg-white p-5 sm:p-6 shadow-2xl"
      data-testid="lp-bilhete-real"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1.5 rounded-l-[20px]"
        style={{ background: "linear-gradient(180deg, var(--amber), var(--forest-2, #0f5238))" }}
      />
      <div className="flex justify-between gap-3 text-[11px] uppercase tracking-[0.14em] text-ink-3">
        <span>
          {t("prova.bilhete.competicao")} · {dataCurta(b.data, i18n.language)}
        </span>
        <span>{t("prova.bilhete.mercado")}</span>
      </div>
      <div className="my-4 flex flex-wrap items-baseline gap-x-3.5">
        <span className="lp-titulo text-[44px] text-forest">{t("prova.bilhete.casa")}</span>
        <span className="text-ink-3">× {t("prova.bilhete.fora")}</span>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-2.5 py-1 text-[12px] font-bold uppercase tracking-[0.08em] text-forest-2">
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
        {t("prova.bilhete.bateu", { placar: b.placar })}
      </span>
      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          ["score", String(b.score), true],
          ["chance", `${numero(b.chance, 1)}%`, false],
          ["odd", b.odd.toFixed(2), false],
          ["casas", String(b.nCasas), false],
        ].map(([chave, valor, destaque]) => (
          <div key={chave as string} className="rounded-xl bg-canvas px-3 py-2">
            <dt className="text-[10px] uppercase tracking-[0.12em] text-ink-3">{t(`prova.bilhete.${chave}`)}</dt>
            <dd className={`text-[17px] font-bold tabular-nums ${destaque ? "text-amber-2" : "text-ink"}`}>{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
