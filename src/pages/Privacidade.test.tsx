import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import Privacidade, { documentoDoIdioma } from './Privacidade';
import { DOCUMENTO_PT } from './termos/pt';
import { DOCUMENTO_ES } from './termos/es';
import type { DocumentoLegal } from './termos/tipos';

vi.mock('@/components/Seo', () => ({ Seo: () => null }));

/**
 * O que este arquivo protege: que os Termos apareçam no idioma de quem lê, que
 * a tradução não perca nem ganhe seção em relação ao original, e que a data
 * mostrada seja a versão gravada no aceite do cadastro.
 */

/** O esqueleto do documento: números de seção, subseções e listas. */
function esqueleto(doc: DocumentoLegal) {
  return doc.secoes.map((s) => ({
    n: s.n ?? null,
    divisor: !!s.divisor,
    blocos: s.blocos.map((b) => (b.sub ? `sub:${b.sub.split(' ')[0]}` : b.itens ? `itens:${b.itens.length}` : 'p')),
  }));
}

describe('Termos de Uso e Política de Privacidade', () => {
  afterEach(() => {
    void i18next.changeLanguage('pt');
  });

  it('a tradução em espanhol tem o mesmo esqueleto do original em português', () => {
    expect(esqueleto(DOCUMENTO_ES)).toEqual(esqueleto(DOCUMENTO_PT));
  });

  it('só a tradução leva o aviso de que prevalece o português', () => {
    expect(DOCUMENTO_PT.avisoDeTraducao).toBeUndefined();
    expect(DOCUMENTO_ES.avisoDeTraducao).toMatch(/prevalece la versión en portugués/);
  });

  it('o texto bate com o produto: teste de 3 dias, sem inglês, e-mail de privacidade definido', () => {
    for (const doc of [DOCUMENTO_PT, DOCUMENTO_ES]) {
      const texto = JSON.stringify(doc);
      expect(texto).not.toMatch(/48 horas/);
      expect(texto).not.toMatch(/\(EN\)/);
      expect(texto).toMatch(/tecnologia@smartbetting\.app/);
      expect(texto).not.toMatch(/contato@smartbetting\.app/);
    }
  });

  it('escolhe o documento pelo idioma ativo', () => {
    expect(documentoDoIdioma('es')).toBe(DOCUMENTO_ES);
    expect(documentoDoIdioma('es-CO')).toBe(DOCUMENTO_ES);
    expect(documentoDoIdioma('pt')).toBe(DOCUMENTO_PT);
    expect(documentoDoIdioma(undefined)).toBe(DOCUMENTO_PT);
  });

  it('em português, mostra o original com a data da versão', () => {
    render(<Privacidade />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Termos de Uso e Política de Privacidade');
    expect(screen.getAllByText(/10 de dezembro de 2026/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/prevalece la versión en portugués/)).not.toBeInTheDocument();
  });

  it('em espanhol, mostra a tradução com o aviso de prevalência', async () => {
    await i18next.changeLanguage('es');
    render(<Privacidade />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Términos de Uso y Política de Privacidad');
    expect(screen.getByText(/prevalece la versión en portugués/)).toBeInTheDocument();
    expect(screen.getAllByText(/10 de diciembre de 2026/).length).toBeGreaterThan(0);
  });
});
