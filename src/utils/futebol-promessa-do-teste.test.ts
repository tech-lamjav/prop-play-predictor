import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ============================================================================
// A guarda que impede a promessa do teste de divergir do produto
// ============================================================================
// A duração do teste grátis é uma PROMESSA, e ela estava escrita em 26 lugares
// de copy espalhados por cinco arquivos: landing do futebol, as quatro
// variações de landing, o bloco de oferta, a tabela de planos, o FAQ, o gate.
// Nenhum deles sabia da existência dos outros.
//
// Enquanto o produto entregou 7 dias isso passou, porque as 26 cópias diziam a
// mesma coisa por sorte. No dia em que o produto passou para 48 horas, cada
// cópia esquecida virou uma página prometendo o que o produto não entrega — e
// promessa de teste na landing não é detalhe de texto, é o que a pessoa viu
// antes de criar a conta.
//
// Esta guarda não confere texto igual: confere a PROMESSA. Desde o #573 o
// teste é de 3 dias com cartão no checkout; se alguém voltar a prometer 48
// horas ou "sem cartão" em qualquer uma dessas telas, quebra aqui.
//
// Mesmo modo de falha das guardas do shape file (#250) e da copy de premissa
// (#272): divergência silenciosa que só aparece quando alguém lê.
// ============================================================================

const RAIZ = resolve(__dirname, '../..');

/**
 * Toda tela que fala da duração do teste grátis para o usuário.
 *
 * `src/seo/public-routes.json` entra aqui porque é a promessa que sai ANTES da
 * tela: `scripts/gen-route-heads.mjs` o transforma no `<head>` servido, e é dele
 * que saem o snippet do Google e o texto de compartilhamento de /futebol/comecar
 * e /planos. Ele foi o único esquecido na primeira varredura, justamente por não
 * parecer tela.
 */
const TELAS = [
  'src/components/futebol/FutebolGate.tsx',
  'src/pages/FutebolLP.tsx',
  'src/pages/FutebolAssinar.tsx',
  'src/pages/Planos.tsx',
  // Os dados estruturados de /planos mudaram para cá na #635.
  'src/seo/planos-jsonld.ts',
  'src/pages/lp/LpVariant.tsx',
  'src/pages/lp/variants.ts',
  // A landing de anúncio passou a falar pelo catálogo `lp` (#596), nas duas
  // línguas: a promessa dela mora ali.
  'src/i18n/locales/pt/lp.json',
  'src/i18n/locales/es/lp.json',
  'src/seo/public-routes.json',
  // Os catálogos entram porque a copy do futebol MUDOU DE CASA (#537, #538): a
  // frase saiu do JSX e passou a viver aqui, um arquivo por idioma. Guarda que
  // só lesse o .tsx passaria a ver tela silenciosa e chamaria isso de aprovado.
  'src/i18n/locales/pt/futebol.json',
  'src/i18n/locales/es/futebol.json',
  // A tabela e o FAQ de /planos também mudaram de casa, e ficaram de fora da
  // primeira guarda: era lá que sobravam promessas de 48 horas (#577).
  'src/i18n/locales/pt/planos.json',
  'src/i18n/locales/es/planos.json',
];

/**
 * Jeitos de prometer o teste ANTIGO.
 *
 * Desde o #573 o produto entrega 3 dias, com cartão no checkout. As duas
 * promessas que viraram mentira são a duração em horas e o "sem cartão" — este
 * último é o pior, porque a pessoa chega ao checkout e descobre ali.
 *
 * "Sem cartão" fora destas telas continua valendo: criar conta, o Betinho
 * grátis e o bolão não pedem cartão, e não estão nesta lista.
 */
const PROMESSA_ANTIGA = [
  /48\s*(?:h\b|horas)/i,
  /sem\s+cart[ãa]o/i,
  /sin\s+tarjeta/i,
];

describe('a promessa do teste grátis', () => {
  it.each(TELAS)('%s não promete o teste antigo', (tela) => {
    const conteudo = readFileSync(resolve(RAIZ, tela), 'utf8')
      .split(/\r?\n/)
      // Comentário de código explica a história e pode citar o teste antigo;
      // o que a guarda vigia é o que a pessoa lê.
      .filter((linha) => !/^\s*(?:\/\/|\*|\/\*)/.test(linha))
      .join('\n');
    const achados = PROMESSA_ANTIGA.flatMap((re) => conteudo.match(re) ?? []);
    expect(
      achados,
      `${tela} promete o teste antigo: ${achados.join(' | ')}. O produto entrega 3 dias, com cartão.`,
    ).toEqual([]);
  });

  it('as telas de venda continuam dizendo quanto o teste dura', () => {
    // Sem isto, apagar a promessa passaria pela guarda de cima: a tela ficaria
    // silenciosa sobre a duração, que é pior que dizê-la errada. Cada IDIOMA é
    // cobrado, porque uma tradução que esquece a duração é a mesma tela
    // silenciosa em espanhol.
    const vendem: [string, RegExp][] = [
      ['src/seo/planos-jsonld.ts', /3\s+dias/i],
      ['src/seo/planos-jsonld.ts', /3\s+días/i],
      ['src/i18n/locales/pt/lp.json', /3\s+dias/i],
      ['src/i18n/locales/es/lp.json', /3\s+días/i],
      ['src/seo/public-routes.json', /3\s+dias/i],
      ['src/seo/public-routes.json', /3\s+días/i],
      ['src/i18n/locales/pt/futebol.json', /3\s+dias/i],
      ['src/i18n/locales/es/futebol.json', /3\s+días/i],
      ['src/i18n/locales/pt/planos.json', /3\s+dias/i],
      ['src/i18n/locales/es/planos.json', /3\s+días/i],
    ];
    for (const [tela, duracao] of vendem) {
      const conteudo = readFileSync(resolve(RAIZ, tela), 'utf8');
      expect(conteudo, `${tela} não diz quanto dura o teste`).toMatch(duracao);
    }
  });
});
