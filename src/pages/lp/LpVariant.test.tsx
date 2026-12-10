import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import esLp from '@/i18n/locales/es/lp.json';
import LpVariant from './LpVariant';
import { LP_VARIANTS } from './variants';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  capture: vi.fn(),
  slug: '',
  user: null as { id: string } | null,
  numeros: { jogos: 6210, campeonatos: 24, oportunidades: 1502 } as Record<string, number> | null,
  navProps: null as Record<string, unknown> | null,
  seoProps: null as Record<string, unknown> | null,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    useParams: () => ({ slug: mocks.slug }),
  };
});

vi.mock('@/hooks/use-numeros-da-lp', () => ({
  useNumerosDaLp: () => ({ data: mocks.numeros, isLoading: false }),
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: mocks.user, isLoading: false }) }));
vi.mock('@posthog/react', () => ({ usePostHog: () => ({ capture: mocks.capture }) }));
vi.mock('@/components/Seo', () => ({
  Seo: (props: Record<string, unknown>) => {
    mocks.seoProps = props;
    return null;
  },
}));
vi.mock('@/pages/NotFound', () => ({ default: () => <p>página não encontrada</p> }));
vi.mock('@/components/AnalyticsNav', () => ({
  default: (props: Record<string, unknown>) => {
    mocks.navProps = props;
    return null;
  },
}));

// O preço da Colômbia vem de variável de ambiente, que o teste não tem. A
// configuração é a de verdade; só os preços entram fixos.
vi.mock('@/config/lp-mercados', async () => {
  const real = await vi.importActual<typeof import('@/config/lp-mercados')>('@/config/lp-mercados');
  return {
    ...real,
    precoDaLp: (mercado: 'co' | 'br') =>
      real.precoDaLp(
        mercado,
        { br: { lancamento: 39.9, cheio: 49.9 }, co: { lancamento: 39900, cheio: 49900 } },
      ),
  };
});

// O CTA leva ao cadastro e de lá ao checkout do Essencial (#598). O país do
// mercado vai junto, para o cadastro abrir com ele marcado.
const RECADO = {
  from: { pathname: '/futebol/assinar', search: '?lp=co-risco' },
  pais: 'CO',
};

function abrir(slug: string) {
  mocks.slug = slug;
  return render(
    <MemoryRouter initialEntries={[`/lp/${slug}`]}>
      <LpVariant />
    </MemoryRouter>,
  );
}

beforeAll(() => {
  // O setup dos testes só liga o português; a LP da Colômbia abre em espanhol.
  i18next.addResourceBundle('es', 'lp', esLp, true, true);
});

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.capture.mockReset();
  mocks.navProps = null;
  mocks.user = null;
  mocks.numeros = { jogos: 6210, campeonatos: 24, oportunidades: 1502 };
  localStorage.clear();
});

afterEach(async () => {
  await i18next.changeLanguage('pt');
});

describe('LP de anúncio por mercado e headline (#596)', () => {
  it('o registro tem as 6 LPs: 2 mercados × 3 headlines', () => {
    expect(LP_VARIANTS.map((v) => v.slug)).toEqual([
      'co-dados',
      'co-risco',
      'co-valor',
      'br-dados',
      'br-risco',
      'br-valor',
    ]);
  });

  it('a LP do Brasil abre em português, com o preço em real e a promoção por tempo limitado', async () => {
    abrir('br-dados');
    expect(
      await screen.findByRole('heading', { level: 1, name: /veja quantos dados apontam pro mesmo lado/i }),
    ).toBeInTheDocument();
    const promo = screen.getByTestId('lp-promo');
    expect(promo).toHaveTextContent('de R$ 49,90 por R$ 39,90/mês');
    expect(promo).toHaveTextContent('Preço de lançamento · por tempo limitado');
  });

  it('a LP da Colômbia abre em espanhol, com o preço em peso, IVA incluído e a promoção por tempo limitado', async () => {
    abrir('co-dados');
    expect(
      await screen.findByRole('heading', { level: 1, name: /mira cuántos datos apuntan al mismo lado/i }),
    ).toBeInTheDocument();
    const promo = screen.getByTestId('lp-promo');
    expect(promo).toHaveTextContent('de $ 49.900 COP a $ 39.900 COP/mes');
    expect(promo).toHaveTextContent('Precio de lanzamiento · por tiempo limitado');
    expect(screen.getByTestId('lp-condicoes')).toHaveTextContent('IVA incluido');
  });

  it('quem já escolheu um idioma no seletor continua nele, mesmo na LP de outro mercado', async () => {
    localStorage.setItem('smartbetting.idioma', 'pt');
    abrir('co-dados');
    expect(
      await screen.findByRole('heading', { level: 1, name: /veja quantos dados apontam pro mesmo lado/i }),
    ).toBeInTheDocument();
    // A moeda continua sendo a do mercado, e não a do idioma.
    expect(screen.getByTestId('lp-promo')).toHaveTextContent('$ 39.900 COP');
  });

  it.each([
    ['br-risco', /se não servir, cancela e não paga nada/i],
    ['br-valor', /só achar a odd que paga mais do que o risco/i],
  ])('/lp/%s mostra a headline do seu eixo', async (slug, titulo) => {
    abrir(slug);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument();
  });

  it('as condições do teste ficam coladas no botão do hero', async () => {
    abrir('br-dados');
    const condicoes = await screen.findByTestId('lp-condicoes');
    expect(condicoes).toHaveTextContent('Plano Essencial');
    expect(condicoes).toHaveTextContent('depois R$ 39,90/mês');
    expect(condicoes).toHaveTextContent('te avisamos no Telegram 1 dia antes de cobrar');
    expect(condicoes).toHaveTextContent('cancele em 2 cliques');
  });

  it('não existe depoimento inventado nem bilhete de casa de apostas', async () => {
    abrir('br-dados');
    await screen.findByTestId('lp-condicoes');
    expect(screen.queryByText(/o que dizem nossos usuários/i)).toBeNull();
    expect(screen.queryByText(/deram green/i)).toBeNull();
    expect(screen.queryByRole('img', { name: /bilhete/i })).toBeNull();
  });

  it('o cabeçalho da LP esconde o "Assinar" e as seções de produto', async () => {
    abrir('br-dados');
    await screen.findByTestId('lp-condicoes');
    expect(mocks.navProps).toMatchObject({ semAssinar: true, semSecoes: true, semTabBar: true });
  });

  it('todo CTA leva ao cadastro e ao teste de 3 dias, e grava mercado e headline', async () => {
    abrir('co-risco');
    const ctas = await screen.findAllByRole('button', { name: 'Empezar mis 3 días gratis' });
    // Hero, teste, preço, fechamento e a barra fixa do celular (escondida por
    // CSS, não removida).
    expect(ctas).toHaveLength(5);
    const posicoes: unknown[] = [];
    for (const cta of ctas) {
      mocks.navigate.mockReset();
      mocks.capture.mockReset();
      await userEvent.click(cta);
      expect(mocks.navigate).toHaveBeenCalledWith('/auth', { state: RECADO });
      expect(mocks.capture).toHaveBeenCalledWith(
        'lp_cta_click',
        expect.objectContaining({ slug: 'co-risco', mercado: 'co', headline: 'risco' }),
      );
      posicoes.push(mocks.capture.mock.calls.find((c) => c[0] === 'lp_cta_click')?.[1].posicao);
    }
    expect(posicoes).toEqual(['hero', 'teste', 'preco', 'fechamento', 'sticky']);
  });

  it('logado, o CTA vai direto ao checkout, sem passar pelo cadastro', async () => {
    mocks.user = { id: 'u1' };
    abrir('br-dados');
    const [cta] = await screen.findAllByRole('button', { name: 'Começar meus 3 dias grátis' });
    await userEvent.click(cta);
    expect(mocks.navigate).toHaveBeenCalledWith('/futebol/assinar?lp=br-dados');
    expect(mocks.capture).toHaveBeenCalledWith('lp_cta_click', expect.objectContaining({ logado: true }));
  });

  it('a visita grava o lp_view com mercado e headline', async () => {
    abrir('br-valor');
    await screen.findByTestId('lp-condicoes');
    expect(mocks.capture).toHaveBeenCalledWith('lp_view', {
      slug: 'br-valor',
      mercado: 'br',
      headline: 'valor',
    });
  });

  it('"ver um exemplo sem cadastro" abre o quadro do futebol', async () => {
    abrir('br-dados');
    await userEvent.click(await screen.findByRole('button', { name: 'Ver um exemplo sem cadastro' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/futebol');
  });

  it.each(['nao-existe', 'mais-razoes', 'sem-metodo'])('/lp/%s cai no 404', (slug) => {
    abrir(slug);
    expect(screen.getByText('página não encontrada')).toBeInTheDocument();
  });

  it('a foto do hero tem descrição no idioma da página', async () => {
    abrir('br-dados');
    const hero = (await screen.findByRole('heading', { level: 1 })).closest('header')!;
    expect(within(hero).getByRole('img', { name: /estádio de futebol vazio à noite/i })).toBeInTheDocument();
  });
});

describe('LP · teste, preço, FAQ e fechamento (#599)', () => {
  it('a linha do tempo do teste diz o dia do aviso e o da cobrança, com o preço do mercado', async () => {
    abrir('br-dados');
    const passos = await screen.findByTestId('lp-teste-passos');
    expect(passos).toHaveTextContent('Não cobramos nada.');
    expect(passos).toHaveTextContent('Te avisamos no Telegram: a cobrança é amanhã.');
    expect(passos).toHaveTextContent('Continuou? R$ 39,90/mês. Cancelou antes? Não paga nada.');
    expect(screen.getByText('Por que pedimos o cartão?')).toBeInTheDocument();
  });

  it('o card do preço tem a promoção e o texto legal colado no botão', async () => {
    abrir('br-dados');
    const card = await screen.findByTestId('lp-preco');
    expect(card).toHaveTextContent('R$ 49,90');
    expect(card).toHaveTextContent('R$ 39,90');
    expect(card).toHaveTextContent('Preço de lançamento · por tempo limitado');
    expect(within(card).getByRole('button', { name: 'Começar meus 3 dias grátis' })).toBeInTheDocument();
    expect(within(card).getByTestId('lp-legal')).toHaveTextContent(
      'Ao começar, você autoriza a cobrança de R$ 39,90 por mês a partir do fim do teste, até cancelar.',
    );
  });

  it('não promete o bônus do guia enquanto ele não existe', async () => {
    abrir('br-dados');
    await screen.findByTestId('lp-preco');
    expect(screen.queryByText(/guia prático dos 10 filtros/i)).toBeNull();
  });

  it('a Colômbia, em espanhol, tem preço em peso com IVA e a pergunta do IVA no FAQ', async () => {
    abrir('co-dados');
    const card = await screen.findByTestId('lp-preco');
    expect(card).toHaveTextContent('$ 39.900 COP');
    expect(card).toHaveTextContent('IVA incluido');
    expect(within(card).getByTestId('lp-legal')).toHaveTextContent('autorizas el cobro de $ 39.900 COP al mes');
    expect(screen.getByText('¿El precio incluye IVA?')).toBeInTheDocument();
    expect(screen.getByText('¿Cómo cancelo?')).toBeInTheDocument();
  });

  it('o FAQ do Brasil não fala de IVA, é numerado e vira dado estruturado', async () => {
    abrir('br-dados');
    expect(await screen.findByText('Quando vou ser cobrado?')).toBeInTheDocument();
    expect(screen.queryByText('O preço inclui IVA?')).toBeNull();
    const ld = mocks.seoProps?.jsonLd as { '@type': string; mainEntity: { name: string }[] };
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity.map((q) => q.name)).toContain('Como eu cancelo?');
    expect(ld.mainEntity).toHaveLength(7);
  });

  it('as fotos das seções têm descrição, tamanho reservado e carregam depois', async () => {
    abrir('br-dados');
    for (const nome of [/pessoa analisando um jogo/i, /bola no gramado/i]) {
      const img = await screen.findByRole('img', { name: nome });
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
    }
  });
});

describe('LP · produto, prova real e quem está por trás (#600)', () => {
  it('a faixa de números mostra o que o mart devolve na hora', async () => {
    abrir('br-dados');
    const faixa = await screen.findByTestId('lp-numeros');
    expect(faixa).toHaveTextContent('6.210');
    expect(faixa).toHaveTextContent('24');
    expect(faixa).toHaveTextContent('1.502');
    expect(faixa).toHaveTextContent('10');
    expect(screen.getByTestId('lp-numeros-fonte')).toHaveTextContent('atualizados em tempo real');
  });

  it('sem resposta do mart, a faixa some, e nenhum número velho aparece', async () => {
    mocks.numeros = null;
    abrir('br-dados');
    await screen.findByTestId('lp-condicoes');
    expect(screen.queryByTestId('lp-numeros')).toBeNull();
    expect(screen.queryByText('5.949')).toBeNull();
  });

  it('o produto aparece com a foto do celular e os cards com dados de exemplo', async () => {
    abrir('br-dados');
    const foto = await screen.findByRole('img', { name: /celular com a tela de análise/i });
    expect(foto).toHaveAttribute('loading', 'lazy');
    expect(foto).toHaveAttribute('width');
    expect(screen.getByText('Quantos dados concordam')).toBeInTheDocument();
    expect(screen.getByText('Alertas no Telegram')).toBeInTheDocument();
  });

  it('a prova real vem com a ressalva e sem o nome da casa de aposta', async () => {
    abrir('br-dados');
    const bilhete = await screen.findByTestId('lp-bilhete-real');
    expect(bilhete).toHaveTextContent('Espanha');
    expect(bilhete).toHaveTextContent('80');
    expect(bilhete).not.toHaveTextContent(/betano|kto/i);
    expect(screen.getByTestId('lp-prova-ressalva')).toHaveTextContent('não publica taxa de acerto');
  });

  it('quem está por trás tem WhatsApp e e-mail do time, sem razão social nem CNPJ', async () => {
    abrir('br-dados');
    const contato = await screen.findByTestId('lp-quem-contato');
    expect(within(contato).getByRole('link', { name: /whatsapp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/'),
    );
    expect(within(contato).getByRole('link', { name: /e-mail/i })).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:/),
    );
    expect(document.body).not.toHaveTextContent(/lamjav|cnpj/i);
  });

  it('em espanhol, a prova e o contato falam espanhol', async () => {
    abrir('co-dados');
    expect(await screen.findByTestId('lp-bilhete-real')).toHaveTextContent('España');
    expect(screen.getByTestId('lp-numeros')).toHaveTextContent('6.210');
    expect(screen.getByTestId('lp-prova-ressalva')).toHaveTextContent('No publicamos tasa de acierto');
    expect(screen.getByText('Quién está detrás')).toBeInTheDocument();
  });
});
