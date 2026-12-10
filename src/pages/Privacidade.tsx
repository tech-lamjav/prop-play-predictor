import { useTranslation } from "react-i18next";
import { useCaminhoNoIdioma } from "@/i18n/use-caminho-no-idioma";
import { Seo } from "@/components/Seo";
import { SeletorDeIdiomaCompacto } from "@/components/SeletorDeIdioma";
import { VERSAO_DOS_TERMOS } from "@/lib/aceite-dos-termos";
import { DOCUMENTO_PT } from "./termos/pt";
import { DOCUMENTO_ES } from "./termos/es";
import type { DocumentoLegal } from "./termos/tipos";

/**
 * Página pública (sem auth) com os Termos de Uso e a Política de Privacidade
 * da SMARTBETTING, no idioma ativo do site.
 *
 * A tela só MONTA: o texto jurídico mora em `./termos/<idioma>.ts`. A versão
 * em português é a original; a em espanhol é tradução e diz isso no topo
 * (decisão do usuário em 10/12/2026).
 *
 * A data mostrada É a versão que fica gravada no aceite do cadastro (#604):
 * as duas saem de VERSAO_DOS_TERMOS para não poderem discordar.
 */
export function documentoDoIdioma(idioma: string | undefined): DocumentoLegal {
  return (idioma ?? "").toLowerCase().startsWith("es") ? DOCUMENTO_ES : DOCUMENTO_PT;
}

function dataDaVersao(locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${VERSAO_DOS_TERMOS}T00:00:00Z`));
}

const Privacidade = () => {
  const { i18n } = useTranslation();
  const noIdioma = useCaminhoNoIdioma();
  const doc = documentoDoIdioma(i18n.language);
  const data = dataDaVersao(doc.locale);

  return (
    <div className="theme-bolao min-h-screen bg-canvas text-ink" lang={doc.locale}>
      {/* /termos renderiza a mesma página; o canonical fica em /privacidade
          pros dois, evitando conteúdo duplicado. */}
      <Seo route="/privacidade" />

      <main className="container mx-auto px-4 sm:px-6 py-12 max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <a href={noIdioma("/")} className="text-sm text-forest hover:text-forest-2 transition-colors">
            {doc.voltar}
          </a>
          {/* O documento existe nos dois idiomas: quem lê escolhe. */}
          <SeletorDeIdiomaCompacto tom="claro" />
        </div>

        <header className="mt-6 border-b border-line pb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{doc.titulo}</h1>
          <p className="mt-3 text-ink-2">{doc.empresa}</p>
          <p className="mt-1 text-sm text-ink-3">
            {doc.ultimaAtualizacao}: {data}
          </p>

          {doc.avisoDeTraducao && (
            <p className="mt-6 rounded-rebrand-md border border-line bg-canvas-2 px-4 py-3 text-sm text-ink-2">
              {doc.avisoDeTraducao}
            </p>
          )}

          <div className="mt-6 rounded-rebrand-md border border-amber bg-amber/10 px-4 py-3">
            <p className="text-sm font-semibold text-ink">{doc.avisoTitulo}</p>
            <p className="mt-1 text-sm text-ink-2">{doc.avisoTexto}</p>
          </div>
        </header>

        <article className="mt-8">
          {doc.secoes.map((secao, i) => (
            <section key={i}>
              {secao.divisor && (
                <h2 className="mt-12 mb-2 text-2xl font-bold tracking-tight text-forest border-b border-line pb-2">
                  {secao.divisor}
                </h2>
              )}
              {secao.n && (
                <h3 className="mt-8 text-lg font-semibold text-ink">
                  {secao.n}. {secao.titulo}
                </h3>
              )}
              {secao.blocos.map((b, j) =>
                b.sub ? (
                  <h4 key={j} className="mt-5 font-semibold text-ink">
                    {b.sub}
                  </h4>
                ) : b.itens ? (
                  <ul key={j} className="mt-3 list-disc pl-6 space-y-1 text-ink-2 leading-relaxed">
                    {b.itens.map((item, k) => (
                      <li key={k}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={j} className="mt-3 text-ink-2 leading-relaxed">
                    {b.p}
                  </p>
                ),
              )}
            </section>
          ))}

          <p className="mt-12 border-t border-line pt-6 text-sm text-ink-3">
            {doc.rodape}: {data}.
          </p>
        </article>
      </main>
    </div>
  );
};

export default Privacidade;
