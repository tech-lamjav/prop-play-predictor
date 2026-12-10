import { Mail, MessageCircle } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { EMAIL_DO_TIME, whatsappFalarComOTime } from "@/config/contato";
import { LpBilheteReal } from "./LpBilheteReal";
import { LpEtiqueta } from "./LpComum";
import { useNumerosDaLp } from "@/hooks/use-numeros-da-lp";
import { FILTROS_POR_JOGO } from "./lp-provas";

// As seções de produto, prova e "quem está por trás" da LP de anúncio (#600).

/**
 * A faixa verde de números, logo depois do hero. Os números vêm do mart na
 * hora; sem eles a faixa não aparece (nunca um número velho ou estimado).
 */
export function LpNumeros() {
  const { t } = useTranslation("lp");
  const { data: numeros, isLoading } = useNumerosDaLp();
  // Ponto de milhar nos dois mercados (Brasil e Colômbia escrevem 5.949). O
  // Intl em espanhol não agrupa número de 4 dígitos e escreveria "5949".
  const formatar = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

  // Carregando: reserva a altura da faixa para a página não pular.
  if (isLoading) return <div className="bg-forest h-[180px] lg:h-[120px]" aria-hidden />;
  if (!numeros) return null;

  const itens = [
    ["jogos", numeros.jogos],
    ["campeonatos", numeros.campeonatos],
    ["oportunidades", numeros.oportunidades],
    ["filtros", FILTROS_POR_JOGO],
  ] as const;

  return (
    <section className="bg-forest text-white" aria-label={t("numeros.fonte")} data-testid="lp-numeros">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
        <dl className="grid grid-cols-2 lg:grid-cols-4 text-center">
          {itens.map(([item, valor], i) => (
            <div
              key={item}
              className={`px-2 py-6 ${i % 2 === 1 ? "border-l border-white/10" : ""} ${i >= 2 ? "border-t border-white/10 lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
            >
              <dd className="lp-titulo text-[40px] sm:text-[44px] text-amber">{formatar(valor)}</dd>
              <dt className="text-[11.5px] uppercase tracking-[0.12em] text-white/70">{t(`numeros.${item}`)}</dt>
            </div>
          ))}
        </dl>
        <p className="pb-4 text-center text-[11.5px] text-white/50" data-testid="lp-numeros-fonte">
          {t("numeros.fonte")}
        </p>
      </div>
    </section>
  );
}

const FILTROS_A_FAVOR = 8;

/** O que tem dentro: a foto do celular e os cards com dados de exemplo. */
export function LpProduto() {
  const { t } = useTranslation("lp");
  const card = "rounded-[18px] border border-line bg-white p-[18px] shadow-sm";

  return (
    <section className="py-20 sm:py-28" aria-labelledby="lp-produto-titulo">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
        <div className="text-center">
          <LpEtiqueta>{t("produto.eyebrow")}</LpEtiqueta>
          <h2 id="lp-produto-titulo" className="lp-titulo text-forest text-[40px] sm:text-[60px] mt-4 text-balance">
            <Trans t={t} i18nKey="produto.titulo" components={[<span className="italic text-amber-2" key="d" />]} />
          </h2>
        </div>

        <div className="mt-12 grid gap-7 lg:grid-cols-[.9fr_1.1fr]">
          <figure className="relative min-h-[480px] overflow-hidden rounded-[22px] shadow-2xl">
            <img
              src="/lp/celular-analise.jpg"
              alt={t("produto.fotoAlt")}
              width={900}
              height={1125}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <figcaption className="absolute left-4 bottom-4 rounded-full bg-forest-deep/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber">
              {t("produto.fotoTag")}
            </figcaption>
          </figure>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className={`${card} sm:col-span-2 border-amber/40`} style={{ background: "linear-gradient(160deg, rgba(212,160,23,.12), #fff 60%)" }}>
              <div className="flex justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-ink-3">
                <span>{t("produto.filtros.rotulo")}</span>
                <span className="text-amber-2">{t("produto.exemplo")}</span>
              </div>
              <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden>
                {Array.from({ length: 10 }, (_, i) => (
                  <i
                    key={i}
                    className={`h-10 rounded-md ${i < FILTROS_A_FAVOR ? "bg-gradient-to-b from-forest-2 to-forest" : "border border-orange-700/30 bg-orange-700/15"}`}
                  />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[11.5px] text-ink-3">
                <span>{t("produto.filtros.aFavor", { n: FILTROS_A_FAVOR })}</span>
                <span>{t("produto.filtros.contra", { n: 10 - FILTROS_A_FAVOR })}</span>
              </div>
              <h3 className="mt-3.5 text-[16.5px] font-bold text-forest">{t("produto.filtros.titulo")}</h3>
              <p className="text-[13.5px] text-ink-2">{t("produto.filtros.texto")}</p>
            </div>

            <div className={`${card} sm:col-span-2`}>
              {[
                ["chance", 58, "bg-forest-2", "58%"],
                ["odd", 51, "bg-line-2", "51%"],
              ].map(([chave, v, cor, rotulo]) => (
                <div key={chave as string} className="my-2 flex items-center gap-2 text-[12px] text-ink-2">
                  <span className="w-[150px] shrink-0">{t(`produto.valor.${chave}`)}</span>
                  <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-canvas-2">
                    <span className={`absolute inset-y-0 left-0 rounded-full ${cor}`} style={{ width: `${v}%` }} />
                  </span>
                  <b className="w-9 text-right text-ink">{rotulo}</b>
                </div>
              ))}
              <h3 className="mt-3.5 text-[16.5px] font-bold text-forest">{t("produto.valor.titulo")}</h3>
              <p className="text-[13.5px] text-ink-2">{t("produto.valor.texto")}</p>
            </div>

            <div className={card}>
              <div className="flex flex-col gap-1.5">
                {[
                  [1, "1.88", false],
                  [2, "1.95", true],
                  [3, "1.90", false],
                ].map(([n, odd, melhor]) => (
                  <div
                    key={n as number}
                    className={`flex justify-between rounded-lg px-2.5 py-1.5 text-[13px] ${melhor ? "border border-forest-2/30 bg-forest-2/10 font-bold text-forest-2" : "bg-canvas"}`}
                  >
                    <span>{t("produto.odds.casa", { n })}</span>
                    <span>{odd}</span>
                  </div>
                ))}
              </div>
              <h3 className="mt-3.5 text-[16.5px] font-bold text-forest">{t("produto.odds.titulo")}</h3>
              <p className="text-[13.5px] text-ink-2">{t("produto.odds.texto")}</p>
            </div>

            <div className={card}>
              <div className="flex flex-col gap-1.5 text-[12.5px]">
                <div className="max-w-[95%] rounded-xl bg-canvas-2 px-3 py-2">⚡ {t("produto.alertas.mensagem")}</div>
                <div className="self-end rounded-xl bg-sky-500/15 px-3 py-2">{t("produto.alertas.resposta")}</div>
              </div>
              <h3 className="mt-3.5 text-[16.5px] font-bold text-forest">{t("produto.alertas.titulo")}</h3>
              <p className="text-[13.5px] text-ink-2">{t("produto.alertas.texto")}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Prova real: o bilhete liquidado com a ressalva colada. */
export function LpProva() {
  const { t } = useTranslation("lp");
  return (
    <section className="py-20 sm:py-28" aria-labelledby="lp-prova-titulo">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <LpEtiqueta>{t("prova.eyebrow")}</LpEtiqueta>
          <h2 id="lp-prova-titulo" className="lp-titulo text-forest text-[40px] sm:text-[60px] mt-4 text-balance">
            <Trans t={t} i18nKey="prova.titulo" components={[<span className="italic text-amber-2" key="d" />]} />
          </h2>
          <p className="text-[17px] text-ink-2 max-w-[560px]">{t("prova.lede")}</p>
          <p className="mt-5 max-w-[440px] text-[12.5px] text-ink-3" data-testid="lp-prova-ressalva">
            {t("prova.ressalva")}
          </p>
        </div>
        <LpBilheteReal />
      </div>
    </section>
  );
}

/** Quem está por trás: contato do time, sem razão social e sem CNPJ. */
export function LpQuemEstaPorTras() {
  const { t } = useTranslation("lp");
  const bloco = "rounded-2xl border border-line bg-white p-5 text-left";
  return (
    <section className="pb-20 sm:pb-28" aria-labelledby="lp-quem-titulo">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 text-center">
        <LpEtiqueta>{t("quem.eyebrow")}</LpEtiqueta>
        <h2 id="lp-quem-titulo" className="lp-titulo text-forest text-[40px] sm:text-[60px] mt-4 text-balance">
          <Trans t={t} i18nKey="quem.titulo" components={[<span className="italic text-amber-2" key="d" />]} />
        </h2>
        <div className="mt-10 grid gap-3.5 md:grid-cols-3">
          <div className={bloco} data-testid="lp-quem-contato">
            <b className="block text-forest mb-1.5">{t("quem.time.titulo")}</b>
            <span className="text-[13.5px] text-ink-2">{t("quem.time.texto")}</span>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={whatsappFalarComOTime()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-3 py-1.5 text-[13px] font-semibold text-forest-2 hover:border-forest/40"
              >
                <MessageCircle className="h-4 w-4" /> {t("quem.time.whatsapp")}
              </a>
              <a
                href={`mailto:${EMAIL_DO_TIME}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-3 py-1.5 text-[13px] font-semibold text-forest-2 hover:border-forest/40"
              >
                <Mail className="h-4 w-4" /> {t("quem.time.email")}
              </a>
            </div>
          </div>
          <div className={bloco}>
            <b className="block text-forest mb-1.5">{t("quem.nunca.titulo")}</b>
            <span className="text-[13.5px] text-ink-2">{t("quem.nunca.texto")}</span>
          </div>
          <div className={bloco}>
            <b className="block text-forest mb-1.5">{t("quem.sempre.titulo")}</b>
            <span className="text-[13.5px] text-ink-2">{t("quem.sempre.texto")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
