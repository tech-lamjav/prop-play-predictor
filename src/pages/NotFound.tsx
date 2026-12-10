import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useCaminhoNoIdioma } from "@/i18n/use-caminho-no-idioma";
import { Seo } from "@/components/Seo";
import { useTranslation } from 'react-i18next';

const NotFound = () => {
  const { t: tComum } = useTranslation('comum');
  const location = useLocation();
  const noIdioma = useCaminhoNoIdioma();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="theme-bolao min-h-screen flex items-center justify-center bg-canvas px-4">
      {/* Sendo SPA, qualquer URL inexistente responde 200 com o shell, e o
          Google trata isso como página fantasma (soft 404). O noindex evita
          que essas URLs entrem no índice. */}
      <Seo noindex title={`${tComum('erro.404.titulo')} | Smart Betting`} />
      <div className="text-center">
        <p className="font-mono text-[13px] font-bold uppercase tracking-[0.2em] text-forest mb-3">{tComum('erro.404.codigo')}</p>
        <h1 className="font-display text-5xl font-black text-ink mb-3">{tComum('erro.404.titulo')}</h1>
        <p className="text-[15px] text-ink-2 mb-6 max-w-sm mx-auto">{tComum('erro.404.texto')}</p>
        <a
          href={noIdioma("/")}
          className="inline-flex items-center justify-center h-11 px-6 rounded-rebrand-md bg-forest text-white font-bold text-sm hover:bg-forest-soft transition-colors"
        >
          {tComum('erro.404.voltar')}
        </a>
      </div>
    </div>
  );
};

export default NotFound;
