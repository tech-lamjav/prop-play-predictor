import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  emReais,
  formatarMes,
  lerValorDigitado,
  mesesEmAberto,
  naMoedaOriginal,
  recebidoNaMao,
  recebidoTotal,
  rotuloDaOrigem,
  situacaoDaReceita,
  textoDosMesesEmAberto,
  valorComoTexto,
  viradaParaOCartao,
  ORIGENS_PARA_LANCAR,
  ROTULO_DA_ORIGEM,
  type OrigemParaLancar,
  type Pagamento,
} from './crm-receita';
import type { EstadoDosPagamentos, PagamentoALancar } from '@/hooks/use-pagamentos';
import { formatarDia } from './crm-lista';

// ============================================================================
// Quanto essa pessoa paga, e o que ela está devendo
// ============================================================================
// O Stripe não vende por Pix e boa parte dos clientes paga por Pix. Essa
// receita acontece fora do gateway e não tinha registro em lugar nenhum: o
// sócio recebia o Pix de um mês e no seguinte não sabia se aquela pessoa tinha
// pagado.
//
// A tela responde três perguntas, nessa ordem: quanto essa pessoa já gerou, o
// que ela está devendo, e o que foi pago mês a mês. A ordem é a da conversa —
// antes de cobrar alguém, o sócio quer saber se vale a pena insistir.
//
// ⚠️ Só o dinheiro de FORA do Stripe. Quem paga por lá já tem registro lá, e
// duas fontes para o mesmo dinheiro discordam. A tela diz isso com essas
// palavras: "recebido na mão".
// ============================================================================

export type EstadoDaReceita =
  { tipo: 'parado' } | { tipo: 'salvando' } | { tipo: 'erro'; recado: string };

/** A assinatura a que os pagamentos pertencem. */
export interface AssinaturaDaReceita {
  /** `YYYY-MM-DD`, o dia em que a assinatura foi dada. */
  comecouEm: string;
  /** Nulo é SEM COBRANÇA: não se combinou valor. */
  valorMensal: number | null;
  /**
   * Se esta pessoa também tem assinatura no gateway.
   *
   * ⚠️ Obrigatório, e não opcional. Esquecer aqui faria a ficha seguir
   * acumulando mês em aberto de quem já paga no cartão, enquanto a fila de
   * inadimplentes — que recebe o mesmo fato — pararia. Duas telas, a mesma
   * pessoa, respostas opostas: é exatamente o defeito que já apareceu duas
   * vezes nesta parte do CRM.
   */
  pagaNoCartao: boolean;
}

const CAMPO =
  'mt-1 h-9 w-full rounded-rebrand-sm border border-line-2 bg-white px-2 text-[13px] text-ink disabled:opacity-60';
const ROTULO = 'block text-[11px] text-ink-2';

/**
 * Uma linha do histórico, com o estorno escondido até alguém pedir.
 *
 * O motivo é obrigatório e o banco recusa sem ele. Pedir num campo que só
 * aparece ao clicar mantém a lista legível: o histórico é lido muitas vezes e
 * estornado quase nunca.
 */
function Lancamento({
  pagamento,
  salvando,
  aoEstornar,
}: {
  pagamento: Pagamento;
  salvando: boolean;
  aoEstornar: (id: string, motivo: string) => void;
}) {
  const { t } = useTranslation('socios');
  const [pedindoMotivo, setPedindoMotivo] = useState(false);
  const [motivo, setMotivo] = useState('');

  return (
    <li className="border-t border-line-2 py-2 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        {/* ⚠️ `formatarMes` e `rotuloDaOrigem` continuam em PORTUGUÊS: os dois
            moram em `crm-receita.ts`, que não entrou nesta migração. */}
        <span className={`text-[13px] ${pagamento.estornado ? 'text-ink-dim' : 'text-ink'}`}>
          <span className="font-bold">{formatarMes(pagamento.mes)}</span>{' '}
          {rotuloDaOrigem(pagamento.origem)} {emReais(pagamento.valor)}
          {/* Pagou em outra moeda: o valor da receita é o que caiu em reais, e
              o que o cliente pagou aparece ao lado, para conferir o câmbio. */}
          {pagamento.valorOriginal !== null && pagamento.moeda !== 'BRL' && (
            <span className="text-ink-dim"> ({naMoedaOriginal(pagamento.valorOriginal, pagamento.moeda)})</span>
          )}
        </span>

        {pagamento.estornado ? (
          <span className="text-[11px] font-bold uppercase tracking-wide text-ink-dim">
            {t('dinheiro.receita.estornado')}
          </span>
        ) : (
          <button
            type="button"
            disabled={salvando}
            onClick={() => setPedindoMotivo(true)}
            className="text-[11px] font-bold text-ink-2 underline hover:text-ink disabled:opacity-40"
          >
            {t('dinheiro.receita.estornar')}
          </button>
        )}
      </div>

      <p className="text-[11px] text-ink-dim">
        {pagamento.estornado
          ? t('dinheiro.receita.motivoDoEstorno', {
              motivo: pagamento.motivoDoEstorno ?? t('dinheiro.receita.motivoNaoRegistrado'),
            })
          : t('dinheiro.receita.caiuEm', { dia: formatarDia(pagamento.pagoEm) })}
      </p>

      {pedindoMotivo && !pagamento.estornado ? (
        <div className="mt-1.5 flex gap-1.5">
          <input
            type="text"
            value={motivo}
            placeholder={t('dinheiro.receita.placeholderMotivo')}
            disabled={salvando}
            aria-label={t('dinheiro.receita.ariaMotivoDoEstorno', {
              mes: formatarMes(pagamento.mes),
            })}
            onChange={(e) => setMotivo(e.target.value)}
            className="h-8 flex-1 rounded-rebrand-sm border border-line-2 bg-white px-2 text-[12px] text-ink"
          />
          <button
            type="button"
            // Sem motivo o banco recusa, e o sócio veria um erro de função em
            // vez de saber que faltou escrever.
            disabled={salvando || motivo.trim() === ''}
            onClick={() => aoEstornar(pagamento.id, motivo.trim())}
            className="h-8 rounded-rebrand-sm bg-ink px-2.5 text-[12px] font-bold text-white disabled:opacity-40"
          >
            {t('dinheiro.receita.confirmar')}
          </button>
        </div>
      ) : null}
    </li>
  );
}

/**
 * A receita de uma pessoa, e o que ela deve.
 *
 * Os meses em aberto são DERIVADOS: todo mês desde o começo da assinatura,
 * menos os que têm pagamento. A alternativa seria gerar uma linha de cobrança
 * por mês, e ela exige um cron que roda todo dia 1º — cron que falha em
 * silêncio deixa de gerar a cobrança, e o sistema esquece de cobrar sem ninguém
 * descobrir.
 */
export function Receita({
  hoje,
  assinatura,
  estado,
  escrita,
  aoLancar,
  aoEstornar,
}: {
  hoje: string;
  assinatura: AssinaturaDaReceita | null;
  estado: EstadoDosPagamentos;
  escrita: EstadoDaReceita;
  aoLancar: (pagamento: PagamentoALancar) => void;
  aoEstornar: (id: string, motivo: string) => void;
}) {
  const { t } = useTranslation('socios');

  /*
   * Os campos guardam NULO enquanto ninguém mexeu, e o valor de verdade sai do
   * que chegou do banco na hora de desenhar.
   *
   * ⚠️ O padrão existe por causa da ordem das coisas: o modal monta antes de os
   * pagamentos chegarem, então um `useState` com o mês em aberto como valor
   * inicial nasceria com a lista vazia e ficaria preso no mês errado. Assim o
   * campo acompanha o que chega, e para de acompanhar assim que alguém digita.
   */
  const [mesEscolhido, setMesEscolhido] = useState<string | null>(null);
  const [valorDigitado, setValorDigitado] = useState<string | null>(null);
  const [origem, setOrigem] = useState<OrigemParaLancar>('pix');
  const [pagoEm, setPagoEm] = useState(hoje);

  // Sem assinatura manual não há pagamento: eles penduram nela. Um formulário
  // aqui não teria onde gravar.
  if (!assinatura) {
    return (
      <p className="text-[13px] text-ink-2">{t('dinheiro.receita.semAssinatura')}</p>
    );
  }

  if (estado.tipo === 'carregando') {
    return <p className="text-[13px] text-ink-2">{t('dinheiro.receita.carregando')}</p>;
  }

  if (estado.tipo === 'erro') {
    return (
      <p className="text-[13px] text-ink-2">{t('dinheiro.receita.erro')}</p>
    );
  }

  const { pagamentos } = estado;
  const naMao = recebidoNaMao(pagamentos);
  const total = recebidoTotal(pagamentos);
  // Só mostra o total quando ele DIFERE do de cá: para quem nunca pagou pelo
  // gateway os dois números são iguais, e repetir o mesmo valor duas vezes com
  // nomes diferentes faria o sócio procurar uma diferença que não existe.
  const temDinheiroDoGateway = total !== naMao;
  /*
   * A virada é calculada UMA vez e entregue às duas contas.
   *
   * Calcular dentro de cada uma faria a mesma regra ter dois donos aqui
   * dentro, que é como o corte de doze meses vazou: a ficha e a fila
   * derivavam por conta própria e começaram a discordar sem nada acender.
   */
  const virada = viradaParaOCartao(assinatura.pagaNoCartao, pagamentos, hoje);
  const abertos = mesesEmAberto(
    assinatura.comecouEm,
    assinatura.valorMensal,
    pagamentos,
    hoje,
    virada,
  );
  const situacao = situacaoDaReceita(
    assinatura.comecouEm,
    assinatura.valorMensal,
    pagamentos,
    hoje,
    virada,
  );

  const mes = mesEscolhido ?? abertos[0] ?? hoje.slice(0, 7);
  const valor = valorDigitado ?? valorComoTexto(assinatura.valorMensal);
  const valorLido = lerValorDigitado(valor);
  const salvando = escrita.tipo === 'salvando';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-[13px] text-ink">
          <Trans
            t={t}
            i18nKey="dinheiro.receita.recebidoNaMao"
            values={{ valor: emReais(naMao) }}
            components={[<span className="font-bold" key="valor" />]}
          />
          {temDinheiroDoGateway ? (
            <span className="text-ink-2">
              {' · '}
              {t('dinheiro.receita.total', { valor: emReais(total) })}
            </span>
          ) : null}
        </p>

        {situacao.tipo === 'devendo' ? (
          <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-[12px] font-bold text-ink">
            {t('dinheiro.comum.devendo', {
              count: situacao.meses,
              total: emReais(situacao.total),
            })}
          </span>
        ) : situacao.tipo === 'em_dia' ? (
          <span className="rounded-full bg-canvas px-2.5 py-1 text-[12px] font-bold text-ink-2">
            {t('dinheiro.receita.emDia')}
          </span>
        ) : (
          <span className="rounded-full bg-canvas px-2.5 py-1 text-[12px] font-bold text-ink-2">
            {t('dinheiro.comum.semCobranca')}
          </span>
        )}
      </div>

      {abertos.length > 0 ? (
        <p className="text-[12px] text-ink-2">
          {/* ⚠️ `textoDosMesesEmAberto` continua em PORTUGUÊS (`crm-receita.ts`). */}
          {t('dinheiro.receita.emAberto', { meses: textoDosMesesEmAberto(abertos) })}
        </p>
      ) : null}

      {/* ⚠️ A virada tem que ser DITA. Sem esta linha, o sócio vê a conta parar
          num mês qualquer e não tem como saber por quê — e o que ele conclui é
          que o sistema esqueceu de contar. */}
      {virada !== null ? (
        <p className="text-[12px] text-ink-2">
          {t('dinheiro.receita.virada', { mes: formatarMes(virada) })}
        </p>
      ) : null}

      {/* Só o que entra fora do Stripe. Escrito na tela porque um total que
          parece ser "tudo que a pessoa pagou" leva a conclusão errada. */}
      <p className="text-[11px] text-ink-dim">
        {/* ⚠️ A frase antiga dizia que só havia o dinheiro de fora do gateway, e
            deixou de ser verdade quando a ficha passou a somar as duas origens.
            O que continua valendo é a distinção entre os dois números — e é ela
            que a linha explica agora. */}
        {t('dinheiro.receita.explicacaoDosDoisNumeros')}
      </p>

      <div className="rounded-rebrand-sm border border-line-2 bg-canvas p-2.5">
        <div className="grid grid-cols-2 gap-2">
          <label className={ROTULO}>
            {t('dinheiro.receita.campoMesPago')}
            <input
              type="month"
              value={mes}
              disabled={salvando}
              aria-label={t('dinheiro.receita.ariaMesPago')}
              onChange={(e) => setMesEscolhido(e.target.value)}
              className={CAMPO}
            />
          </label>

          <label className={ROTULO}>
            {t('dinheiro.receita.campoValor')}
            <input
              type="text"
              inputMode="decimal"
              value={valor}
              // O símbolo da moeda segue a MOEDA, e não o idioma, como em `fmtDinheiro`.
              placeholder="R$"
              disabled={salvando}
              aria-label={t('dinheiro.receita.ariaValor')}
              onChange={(e) => setValorDigitado(e.target.value)}
              className={CAMPO}
            />
          </label>

          <label className={ROTULO}>
            {t('dinheiro.receita.campoComoCaiu')}
            <select
              value={origem}
              disabled={salvando}
              aria-label={t('dinheiro.receita.ariaOrigem')}
              onChange={(e) => setOrigem(e.target.value as OrigemParaLancar)}
              className={CAMPO}
            >
              {/* ⚠️ `ROTULO_DA_ORIGEM` continua em PORTUGUÊS (`crm-receita.ts`). O
                  `key` é o valor CRU do banco, que nunca se traduz. */}
              {ORIGENS_PARA_LANCAR.map((o) => (
                <option key={o} value={o}>
                  {ROTULO_DA_ORIGEM[o]}
                </option>
              ))}
            </select>
          </label>

          <label className={ROTULO}>
            {t('dinheiro.receita.campoDiaQueCaiu')}
            <input
              type="date"
              value={pagoEm}
              max={hoje}
              disabled={salvando}
              aria-label={t('dinheiro.receita.ariaDiaQueCaiu')}
              onChange={(e) => setPagoEm(e.target.value)}
              className={CAMPO}
            />
          </label>
        </div>

        {escrita.tipo === 'erro' && (
          <p className="mt-2 text-[12px] font-bold text-ink">{escrita.recado}</p>
        )}

        <button
          type="button"
          // Valor ilegível trava aqui. Deixar passar gravaria outro número, e um
          // número errado de dinheiro é pior que número nenhum: o sócio age em
          // cima dele.
          disabled={salvando || typeof valorLido !== 'number' || !mes || !pagoEm}
          onClick={() => {
            if (typeof valorLido !== 'number') return;
            aoLancar({ mes, valor: valorLido, origem, pagoEm });
            // Só o que é de UM lançamento volta ao padrão. A origem e o dia
            // costumam se repetir quando se lança dois meses seguidos.
            setMesEscolhido(null);
            setValorDigitado(null);
          }}
          className="mt-2 h-9 w-full rounded-rebrand-sm bg-forest px-3 text-[13px] font-bold text-white disabled:opacity-40"
        >
          {salvando ? t('dinheiro.comum.gravando') : t('dinheiro.receita.registrarPagamento')}
        </button>

        {valorLido === 'invalido' ? (
          <p className="mt-1 text-[11px] text-ink-2">{t('dinheiro.comum.valorIlegivel')}</p>
        ) : (
          <p className="mt-1 text-[11px] text-ink-dim">{t('dinheiro.receita.registrarEmpurra')}</p>
        )}
      </div>

      {pagamentos.length > 0 ? (
        <ul>
          {pagamentos.map((p) => (
            <Lancamento key={p.id} pagamento={p} salvando={salvando} aoEstornar={aoEstornar} />
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-ink-2">{t('dinheiro.receita.nenhumPagamento')}</p>
      )}
    </div>
  );
}
