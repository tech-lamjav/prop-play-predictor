import { afterEach, describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import esComum from '@/i18n/locales/es/comum.json';
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { WHATSAPP_DO_TIME, whatsappDoTime, whatsappFalarComOTime } from './contato';

// ============================================================================
// O WhatsApp do time é um número só, escrito num lugar só
// ============================================================================
// O pedido do produto não foi "coloque o WhatsApp no menu" — foi "o mesmo link
// que tem no rodapé". Isso é uma exigência de IGUALDADE entre arquivos, e
// igualdade é justamente o que uma string copiada não sustenta: basta alguém
// trocar o número num lugar para metade do app passar a mandar a pessoa para um
// telefone que não atende.
//
// A igualdade entre os DOIS MENUS mora em menu-da-conta.test.ts, porque desde
// que eles passaram a ler o mesmo catálogo o assunto é de lá. Aqui fica o
// rodapé, que tem lista própria por ser outro componente.
// ============================================================================

const FOOTER = readFileSync(resolve(__dirname, '../components/Footer.tsx'), 'utf8').replace(
  /\r\n/g,
  '\n',
);

/**
 * O número, tirado da própria constante.
 *
 * Não escrito à mão de propósito: o teste abaixo varre o app inteiro atrás
 * dele, e um literal aqui faria o arquivo de teste se acusar.
 */
const NUMERO_CRU = WHATSAPP_DO_TIME.split('/').pop() as string;

describe('contato do time', () => {
  it('o WhatsApp é um link wa.me', () => {
    expect(WHATSAPP_DO_TIME).toMatch(/^https:\/\/wa\.me\/\d+$/);
  });

  it('a mensagem pronta é codificada, e não escrita à mão', () => {
    // Acento e espaço quebram a URL. Um link do bolão foi escrito com o %C3%A1
    // digitado na mão, e é isso que este teste impede de virar hábito.
    expect(whatsappDoTime('Olá, tudo bem?')).toBe(
      `${WHATSAPP_DO_TIME}?text=Ol%C3%A1%2C%20tudo%20bem%3F`,
    );
  });

  it('o link de falar com o time leva mensagem pronta', () => {
    const link = whatsappFalarComOTime();
    expect(link).toContain(`${WHATSAPP_DO_TIME}?text=`);
    expect(decodeURIComponent(link.split('?text=')[1])).toMatch(/\S/);
  });

  describe('a mensagem pronta fala o idioma de quem escreve', () => {
    // Era uma constante calculada uma vez, em português: o colombiano abria o
    // WhatsApp com "Oi! Preciso de ajuda" já digitado.
    afterEach(async () => {
      await i18next.changeLanguage('pt');
    });

    const mensagem = () => decodeURIComponent(whatsappFalarComOTime().split('?text=')[1]);

    it('em espanhol, sai em espanhol', async () => {
      i18next.addResourceBundle('es', 'comum', esComum, true, true);
      await i18next.changeLanguage('es');
      expect(mensagem()).toBe(esComum.contato.mensagemDeAjuda);
    });

    it('com o catálogo ainda não carregado, vai sem mensagem, e não com a chave', () => {
      // O instante antes da rede responder. A preparação dos testes tem recuo
      // para português, então o "não carregado" é simulado direto.
      const espiao = vi.spyOn(i18next, 'exists').mockReturnValue(false);
      try {
        expect(whatsappFalarComOTime()).toBe(WHATSAPP_DO_TIME);
      } finally {
        espiao.mockRestore();
      }
    });

    it('trocar o idioma troca o link, sem recarregar', async () => {
      i18next.addResourceBundle('es', 'comum', esComum, true, true);
      const emPortugues = mensagem();
      await i18next.changeLanguage('es');
      expect(mensagem()).not.toBe(emPortugues);
    });
  });

  it('o rodapé lê a constante, e não repete o número na mão', () => {
    expect(FOOTER).toContain("from '@/config/contato'");
    expect(FOOTER).not.toContain(NUMERO_CRU);
  });

  it('"Falar com o time" no rodapé não é mais e-mail', () => {
    // ⚠️ Esta guarda procurava a linha com o TEXTO `label: 'Falar com o time'`.
    // Quando o rodapé foi traduzido (#532) o rótulo virou chave e o par
    // rótulo/destino passou a ocupar duas linhas: a busca não achou nada e o
    // teste quebrou. Quebrar foi o comportamento CERTO — outra guarda desta
    // mesma migração casava por `label: '` e teria passado a aprovar qualquer
    // coisa, calada.
    //
    // Agora ela ancora na CHAVE, que é estável, e olha a janela de linhas do
    // item em vez de exigir tudo numa linha só.
    const linhas = FOOTER.split('\n');
    const i = linhas.findIndex((l) => l.includes('rodape.links.falarComOTime'));
    expect(i, 'o item "Falar com o time" sumiu do rodapé').toBeGreaterThanOrEqual(0);

    const item = linhas.slice(i, i + 4).join('\n');
    expect(item).toContain('whatsappFalarComOTime()');
    expect(item).not.toContain('mailto:');
  });

  it('o número não aparece em mais nenhum arquivo do app', () => {
    // Este é o teste que torna o comentário lá em cima verdadeiro. Sem ele, o
    // módulo AFIRMA ser a fonte única e três telas de paywall e o modal do
    // bolão seguiam com o número escrito na mão — a promessa valia só para
    // quem tivesse lido os dois lugares.
    const raiz = resolve(__dirname, '..');
    const fora: string[] = [];

    const varrer = (dir: string) => {
      for (const item of readdirSync(dir, { withFileTypes: true })) {
        const caminho = resolve(dir, item.name);
        if (item.isDirectory()) {
          varrer(caminho);
          continue;
        }
        if (!/\.(ts|tsx)$/.test(item.name)) continue;
        if (caminho === resolve(__dirname, 'contato.ts')) continue;
        if (readFileSync(caminho, 'utf8').includes(NUMERO_CRU)) {
          fora.push(relative(raiz, caminho).replace(/\\/g, '/'));
        }
      }
    };
    varrer(raiz);

    expect(fora).toEqual([]);
  });
});
