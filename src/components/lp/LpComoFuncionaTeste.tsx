import { Trans, useTranslation } from "react-i18next";
import type { PrecoDaLp } from "@/config/lp-mercados";
import { LpBotaoCta, LpEtiqueta } from "./LpComum";

/**
 * Como funciona o teste (#599): o que acontece em cada um dos 3 dias, antes de
 * a pessoa colocar o cartão. É a resposta ao medo de "vão me cobrar sem eu
 * perceber": hoje nada, dia 2 o aviso, dia 3 a cobrança só de quem continuou.
 */
const PASSOS = [
  { chave: "hoje", numero: "0", alerta: false },
  { chave: "dias", numero: "1", alerta: false },
  { chave: "aviso", numero: "2", alerta: true },
  { chave: "cobranca", numero: "3", alerta: true },
] as const;

export function LpComoFuncionaTeste({ preco, onCta }: { preco: PrecoDaLp; onCta: () => void }) {
  const { t } = useTranslation("lp");
  const destaque = [<b className="font-bold text-white" key="b" />];

  return (
    <section
      className="text-white py-20 sm:py-28"
      style={{
        background:
          "radial-gradient(ellipse 50% 60% at 90% 0%, rgba(212,160,23,.2), transparent 60%), linear-gradient(160deg, #0a3d2e, #051f12)",
      }}
      aria-labelledby="lp-teste-titulo"
    >
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 grid gap-12 lg:grid-cols-2 lg:items-center">
        <figure className="relative overflow-hidden rounded-[22px] lg:[clip-path:polygon(0_0,100%_0,92%_100%,0_100%)]">
          <img
            src="/lp/pessoa-no-sofa.jpg"
            alt={t("teste.fotoAlt")}
            width={1200}
            height={800}
            loading="lazy"
            decoding="async"
            className="w-full aspect-[4/3] lg:aspect-[4/5] object-cover object-[35%_50%]"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-forest-deep/70 to-transparent" />
          <figcaption className="absolute left-5 right-12 bottom-5 text-[14px] text-white">
            {t("teste.citacao")}
          </figcaption>
        </figure>

        <div>
          <LpEtiqueta escura>{t("teste.eyebrow")}</LpEtiqueta>
          <h2 id="lp-teste-titulo" className="lp-titulo text-[40px] sm:text-[56px] mt-4 mb-3 text-balance">
            <Trans t={t} i18nKey="teste.titulo" components={[<span className="italic text-amber" key="d" />]} />
          </h2>
          <p className="text-[16px] text-white/70">{t("teste.lede")}</p>

          <ol className="mt-7 flex flex-col gap-2.5" data-testid="lp-teste-passos">
            {PASSOS.map(({ chave, numero, alerta }) => {
              const passo = chave === "cobranca" && !preco.preco ? "cobrancaSemPreco" : chave;
              return (
                <li
                  key={chave}
                  className={`grid grid-cols-[40px_1fr] gap-3.5 items-start rounded-2xl border px-4 py-3.5 ${
                    alerta ? "border-amber/25 bg-amber/10" : "border-white/10 bg-white/5"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`grid h-[34px] w-[34px] place-items-center rounded-full border-2 text-[13px] font-extrabold ${
                      alerta ? "border-amber text-amber" : "border-emerald-400 text-emerald-400"
                    }`}
                  >
                    {numero}
                  </span>
                  <div>
                    <h3 className="text-[12px] uppercase tracking-[0.12em] text-white/60">
                      {t(`teste.passos.${passo}.quando`)}
                    </h3>
                    <p className="text-[14.5px]">
                      <Trans
                        t={t}
                        i18nKey={`teste.passos.${passo}.texto`}
                        values={{ preco: preco.preco ?? "" }}
                        components={destaque}
                      />
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="mt-4 border-t border-dashed border-white/20 pt-4 text-[13.5px] text-white/75">
            <b className="text-white">{t("teste.porque.titulo")}</b> {t("teste.porque.texto")}
          </p>

          <div className="mt-7">
            <LpBotaoCta onClick={onCta}>{t("hero.cta")}</LpBotaoCta>
          </div>
        </div>
      </div>
    </section>
  );
}
