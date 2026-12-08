import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, Sparkles } from 'lucide-react';
import { useFutebolAccess } from '@/hooks/use-futebol-data';
import type { FutebolAccess } from '@/services/futebol-data.service';
import { dataDaCobranca, dataDoFimDoAcesso, restanteDoTeste, tempoDeTeste } from './tempo-de-teste';
import { faixaDeAcessoAparece } from '@/utils/futebol-bloqueio';
import { onboardingFrom, ONBOARDING_SRC_GATE_FUTEBOL } from '@/utils/onboarding-return';

/**
 * Quem se cadastra a partir de uma tela do futebol termina no futebol, não no
 * hub — o destino viaja junto com a ida para o cadastro.
 *
 * Sem isto, quem entrava pelo "Espiar sem login" da landing e criava conta aqui
 * dentro caía no hub, que é justamente o atrito que as landings deixaram de ter.
 */
const IR_PRO_CADASTRO = {
  state: { from: onboardingFrom(ONBOARDING_SRC_GATE_FUTEBOL, '/futebol') },
} as const;

/**
 * O acesso ao Futebol e o teste grátis.
 *
 * Desde o #576 o teste é de 3 dias, com cartão no checkout do Stripe: abrir o
 * módulo não dá mais nada. Quem está NO teste (o com cartão, ou o antigo de 48
 * horas que ainda corre) vê tudo. Quem não tem acesso é o deslogado, o logado
 * sem assinatura (`locked`) e o do teste antigo que acabou (`expired`), e para
 * esses nada que saia do modelo aparece: a aposta, o mercado, a odd, a chance,
 * o Score, a faixa e as premissas.
 *
 * A vantagem sobre o preço estava nesta lista até o #519. Ela continua chegando
 * anulada do banco para quem não assina — o portão não mudou —, mas saiu da
 * tela para TODO MUNDO, então já não é o que separa assinante de visitante.
 *
 * O que continua aberto é fato público de futebol — quem joga, quando, como
 * terminou —, mais o passado já liquidado, que é registro do que foi publicado
 * e não aposta que alguém ainda possa fazer.
 *
 * ⚠️ A fechadura é do BANCO, não daqui. A guarda `futebol_acesso_do_chamador`
 * não devolve o campo, e esta camada só desenha o cadeado no lugar vazio. Antes
 * era o contrário — o dado vinha inteiro e a tela borrava —, e borrão não é
 * fechadura: o texto seguia no HTML e a força fixa em pixels deixava o número
 * grande legível.
 */

/**
 * O lugar de um número que quem não assinou não recebe.
 *
 * Substituiu o `Blur`, que era a fechadura errada por dois motivos. O texto
 * borrado continuava no HTML, legível no inspetor. E a força era fixa em pixels,
 * então protegia ao contrário: 6px escondiam um rótulo de 11px e deixavam o
 * Score de 44px perfeitamente legível — quanto maior e mais valioso o número,
 * mais exposto ele ficava.
 *
 * Agora o dado nem chega: a guarda `futebol_acesso_do_chamador` no banco não
 * devolve o campo. Aqui só sobra dizer que existe algo ali e que ele é pago.
 */
export function ValorBloqueado({ rotulo, className = '' }: { rotulo?: string; className?: string }) {
  const { t } = useTranslation('futebol');
  return (
    <span
      title={t('gate.disponivelParaAssinantes')}
      className={`inline-flex items-center gap-1 align-middle text-ink-3 ${className}`}
    >
      <Lock className="w-3 h-3" aria-hidden />
      {/* Com rótulo visível o texto só para leitor de tela sai: os dois juntos
          fazem a mesma informação ser anunciada duas vezes. */}
      {rotulo ? <span>{rotulo}</span> : <span className="sr-only">{t('gate.disponivelParaAssinantes')}</span>}
    </span>
  );
}

/**
 * O lugar de uma oportunidade inteira que não é entregue.
 *
 * A home mostra um destes por linha que o board contou: o assinante em potencial
 * vê QUANTAS oportunidades existem hoje, e nenhuma delas. Some-las apagaria da
 * tela que existe produto ali dentro; mostrá-las é o vazamento que fechamos.
 */
export function CartaoBloqueado({ className = '' }: { className?: string }) {
  const { t } = useTranslation('futebol');
  return (
    <div
      className={`rounded-rebrand-md border border-dashed border-line-2 bg-canvas-2/60 p-4 flex items-center gap-3 ${className}`}
    >
      <span className="w-8 h-8 rounded-full bg-forest/10 text-forest grid place-items-center shrink-0">
        <Lock className="w-4 h-4" />
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-ink">{t('gate.cartao.titulo')}</div>
        <p className="text-[12px] text-ink-2 leading-snug">{t('gate.cartao.descricao')}</p>
      </div>
    </div>
  );
}

/** Selo de cadeado pequeno, pra sinalizar o que está bloqueado. */
export function LockPill({ className = '' }: { className?: string }) {
  const { t } = useTranslation('futebol');
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-forest/10 text-forest text-[10px] font-bold px-2 py-0.5 ${className}`}>
      <Lock className="w-2.5 h-2.5" /> {t('gate.premium')}
    </span>
  );
}

/**
 * Chip discreto de status do trial pro cabeçalho (padrão de mercado).
 * Busca o acesso sozinho — só renderizar nas rotas de Futebol.
 * - trial: pílula neutra "Teste · 31h" (vira âmbar nas últimas 12 horas); no
 *   teste com cartão, o título diz o dia da cobrança
 * - deslogado, ou logado que ainda pode testar: "3 dias grátis" (forest)
 * - logado sem teste, ou teste antigo que acabou: "Assinar Futebol" (forest)
 * - assinante que cancelou: "Cancelado · até 10/12" (#589)
 * - assinante: nada
 */
export function FutebolTrialChip() {
  const { t } = useTranslation('futebol');
  const navigate = useNavigate();
  const { data: access } = useFutebolAccess();
  if (!access) return null;

  if (access.state === 'subscribed') {
    // Cancelou e ainda tem acesso: a pílula diz até quando, e leva para a
    // assinatura, onde dá para voltar atrás pelo portal. Sem cancelamento,
    // assinante não vê pílula nenhuma.
    const ate = dataDoFimDoAcesso(access);
    if (!ate) return null;
    return (
      <button
        onClick={() => navigate('/settings')}
        title={t('gate.chip.tituloCancelado', { data: ate })}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[11px] font-semibold border transition border-line bg-canvas-2 text-ink-2 hover:bg-canvas"
      >
        {t('gate.chip.rotuloCancelado', { data: ate })}
      </button>
    );
  }

  if (access.state === 'trial') {
    const tempo = tempoDeTeste(access);
    // Sem tempo não há pílula: uma pílula de teste sem número restante não
    // informa nada e ainda ocupa o lugar de quem informa.
    if (!tempo) return null;

    // ⚠️ A frase longa vem do CATÁLOGO, e não do campo `longo` do tempo de
    // teste. Aquele campo é português escrito dentro de `tempo-de-teste.ts`, e
    // numa tela em espanhol este título lia "Prueba gratis · faltam 31 horas".
    // A peça que resolve isto (`restanteDoTeste`) nasceu no #538 e ficou sem
    // ser ligada aqui — foi uma revisão de dois eixos que pegou.
    //
    // O recuo para `tempo.longo` cobre o caso em que o acesso deixa de ser
    // teste entre as duas chamadas: preferir português a não mostrar nada.
    const restante = restanteDoTeste(access);
    const fraseDoRestante = !restante
      ? tempo.longo
      : restante.unidade === 'menosDeUmaHora'
        ? t('teste.restanteMenosDeUmaHora')
        : restante.unidade === 'dias'
          ? t('teste.restanteDias', { count: restante.quantidade })
          : t('teste.restanteHoras', { count: restante.quantidade });
    // A pílula aparece no celular também. Era `hidden sm:inline-flex`, e sumia
    // abaixo de 640px — o que significava nenhum contador no celular, porque
    // durante o teste ela é a ÚNICA superfície que mostra o tempo restante: a
    // faixa do gate não aparece no estado de teste, de propósito. Com 7 dias
    // isso passava; com 48 horas a urgência é o produto, e esconder o relógio
    // de quem está no celular é esconder a oferta de quase todo o tráfego.
    // No teste com cartão (#576) o fim é a primeira cobrança, e a pílula diz o
    // dia. Quem está nele já é assinante: o clique não leva para a venda.
    const cobranca = dataDaCobranca(access);
    return (
      <button
        onClick={() => navigate(cobranca ? '/futebol/oportunidades' : '/futebol/assinar')}
        title={
          cobranca
            ? t('gate.chip.tituloComCartao', { tempo: fraseDoRestante, data: cobranca })
            : t('gate.chip.titulo', { tempo: fraseDoRestante })
        }
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[11px] font-semibold border transition ${
          tempo.acabando ? 'border-amber/50 bg-amber/15 text-amber-2 hover:bg-amber/25' : 'border-line bg-canvas-2 text-ink-2 hover:bg-canvas'
        }`}
      >
        <Sparkles className="w-3 h-3" /> {t('gate.chip.rotulo', { tempo: tempo.curto })}
      </button>
    );
  }

  // Logado sem acesso vai para o checkout; deslogado, para o cadastro. O
  // convite de teste só aparece para quem ainda pode testar — prometer 3 dias a
  // quem o checkout vai cobrar direto é a promessa que não se cumpre.
  const logado = access.state !== 'anon';
  const convidaParaTestar = access.state === 'anon' || (access.state === 'locked' && access.teste_disponivel === true);
  return (
    <button
      onClick={() => (logado ? navigate('/futebol/assinar') : navigate('/auth', IR_PRO_CADASTRO))}
      className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-bold bg-forest text-canvas hover:bg-forest-2 transition"
    >
      {convidaParaTestar ? <Sparkles className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
      {convidaParaTestar ? t('gate.diasGratis') : t('gate.assinarFutebol')}
    </button>
  );
}

/**
 * Faixa de estado do acesso, pra colocar no topo das telas de valor:
 * - trial: nada (o chip do cabeçalho é quem conta o tempo)
 * - anon: CTA pra criar conta
 * - locked com teste disponível: CTA pra começar os 3 dias no checkout
 * - locked sem teste, ou expired: CTA pra assinar
 * - subscribed: nada
 */
export function FutebolAccessBanner({ access, className = '' }: { access?: FutebolAccess; className?: string }) {
  const { t } = useTranslation('futebol');
  const navigate = useNavigate();
  if (!access || !faixaDeAcessoAparece(access)) return null;

  // Três faixas: deslogado (criar conta), logado que ainda pode testar
  // (começar os 3 dias no checkout) e logado sem teste (assinar). O teste
  // antigo que acabou cai na terceira, com o título de "acabou".
  const faixa =
    access.state === 'anon'
      ? { titulo: t('gate.faixa.anonTitulo'), texto: t('gate.faixa.anonTexto'), cta: t('gate.faixa.criarConta') }
      : access.state === 'locked' && access.teste_disponivel === true
        ? { titulo: t('gate.faixa.testeTitulo'), texto: t('gate.faixa.testeTexto'), cta: t('gate.faixa.comecarTeste') }
        : access.state === 'expired'
          ? { titulo: t('gate.faixa.expiradoTitulo'), texto: t('gate.faixa.expiradoTexto'), cta: t('gate.assinarFutebol') }
          : { titulo: t('gate.faixa.assinarTitulo'), texto: t('gate.faixa.expiradoTexto'), cta: t('gate.assinarFutebol') };
  const logado = access.state !== 'anon';
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center gap-3 rounded-rebrand-md border border-forest/30 bg-forest/[0.06] px-4 py-3 ${className}`}>
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <span className="w-8 h-8 rounded-full bg-forest text-canvas grid place-items-center shrink-0"><Lock className="w-4 h-4" /></span>
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-ink">{faixa.titulo}</div>
          <p className="text-[12px] text-ink-2 leading-snug">{faixa.texto}</p>
        </div>
      </div>
      <button
        onClick={() => (logado ? navigate('/futebol/assinar') : navigate('/auth', IR_PRO_CADASTRO))}
        className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-rebrand-sm bg-forest text-canvas text-[12px] font-bold px-4 h-9 hover:bg-forest-2 transition"
      >
        {faixa.cta}
      </button>
    </div>
  );
}
