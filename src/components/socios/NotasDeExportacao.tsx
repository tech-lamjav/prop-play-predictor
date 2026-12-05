import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  avisoDeFimDeMes,
  notasDoMes,
  type PagamentoEmPeso,
} from './crm-colombia';
import { emReais, formatarMes } from './crm-receita';
import { formatarDia } from './crm-lista';
import { useRegistrarNota } from '@/hooks/use-pagamentos-em-peso';

/**
 * As NFS-e de exportação de um mês (#570, #571).
 *
 * A nota sai sozinha pelo script local (`scripts/emitir-notas-colombia.ts`,
 * #566), que grava o número aqui. Quando o script não puder emitir (fatura sem
 * nome ou endereço, computador desligado no fim do mês), a nota é emitida no
 * portal por um sócio. Esta tela dá o que ele precisa para emitir —
 * o valor bruto em reais e o link da fatura do Stripe, onde estão nome e
 * endereço do tomador — e guarda o número quando ele volta.
 *
 * O mesmo bloco é o relatório do mês para a Contabilizei: as notas emitidas,
 * o total, e o que ainda falta.
 */
export function NotasDeExportacao({
  pagamentos,
  mes,
  hoje,
}: {
  pagamentos: PagamentoEmPeso[];
  /** `YYYY-MM`. */
  mes: string;
  /** `YYYY-MM-DD`, o dia de Brasília. */
  hoje: string;
}) {
  const { t } = useTranslation('socios');
  const notas = notasDoMes(pagamentos, mes);
  // O aviso só faz sentido no mês corrente: num mês passado, o prazo já foi.
  const aviso = hoje.slice(0, 7) === mes ? avisoDeFimDeMes(hoje, notas.pendentes.length) : null;

  return (
    <section className="mt-6 rounded-rebrand-md border border-line-2 bg-white px-4 py-3">
      <h2 className="mb-1 text-[15px] font-bold text-ink">
        {t('paginas.colombia.notas.titulo', { mes: formatarMes(mes) })}
      </h2>
      <p className="mb-3 text-[13px] text-ink-2">{t('paginas.colombia.notas.introducao')}</p>

      {aviso && (
        <p className="mb-3 rounded-rebrand-sm bg-amber-50 px-3 py-2 text-[13px] font-bold text-amber-800">
          {t('paginas.colombia.notas.aviso', {
            count: aviso.pendentes,
            dias: aviso.diasRestantes,
          })}
        </p>
      )}

      <h3 className="mt-2 text-[13px] font-bold uppercase tracking-wide text-ink-2">
        {t('paginas.colombia.notas.pendentes', { count: notas.pendentes.length })}
      </h3>
      {notas.pendentes.length === 0 ? (
        <p className="py-2 text-[14px] text-ink-2">{t('paginas.colombia.notas.semPendentes')}</p>
      ) : (
        <ul>
          {notas.pendentes.map((p) => (
            <NotaPendente key={p.id} pagamento={p} hoje={hoje} />
          ))}
        </ul>
      )}

      <h3 className="mt-4 text-[13px] font-bold uppercase tracking-wide text-ink-2">
        {t('paginas.colombia.notas.emitidas', { count: notas.emitidas.length })}
      </h3>
      {notas.emitidas.length === 0 ? (
        <p className="py-2 text-[14px] text-ink-2">{t('paginas.colombia.notas.semEmitidas')}</p>
      ) : (
        <ul>
          {notas.emitidas.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line-2 py-2 text-[14px] first:border-t-0"
            >
              <span className="text-ink">
                {t('paginas.colombia.notas.numero', { numero: p.notaNumero })} ·{' '}
                {formatarDia(p.notaEmitidaEm ?? p.pagoEm)}
                {p.estornadoEm && (
                  <span className="text-ink-2"> · {t('paginas.colombia.notas.estornada')}</span>
                )}
              </span>
              <span className="tabular-nums text-ink">{emReais(p.valorEmReais)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-baseline justify-between border-t border-line-2 pt-3">
        <span className="text-[14px] font-bold text-ink">{t('paginas.colombia.notas.total')}</span>
        <span className="tabular-nums text-[14px] font-bold text-ink">
          {emReais(notas.totalEmitidoEmReais)}
        </span>
      </div>
      <p className="mt-2 text-[12px] text-ink-2">{t('paginas.colombia.notas.contabilizei')}</p>
    </section>
  );
}

function NotaPendente({ pagamento, hoje }: { pagamento: PagamentoEmPeso; hoje: string }) {
  const { t } = useTranslation('socios');
  const registrar = useRegistrarNota();
  const [numero, setNumero] = useState('');
  const [emitidaEm, setEmitidaEm] = useState(hoje);

  return (
    <li className="border-t border-line-2 py-2 first:border-t-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px]">
        <span className="text-ink">
          {formatarDia(pagamento.pagoEm)} ·{' '}
          {pagamento.stripeInvoiceId ? (
            <a
              href={`https://dashboard.stripe.com/invoices/${pagamento.stripeInvoiceId}`}
              target="_blank"
              rel="noreferrer"
              className="text-forest underline"
            >
              {t('paginas.colombia.notas.verFatura')}
            </a>
          ) : (
            <span className="text-ink-2">{t('paginas.colombia.notas.semFatura')}</span>
          )}
        </span>
        {/* O valor da nota: o bruto em reais que o Stripe converteu. */}
        <span className="tabular-nums font-bold text-ink">{emReais(pagamento.valorEmReais)}</span>
      </div>

      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!numero.trim()) return;
          registrar.mutate({ pagamentoId: pagamento.id, numero: numero.trim(), emitidaEm });
        }}
      >
        <input
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          placeholder={t('paginas.colombia.notas.campoNumero')}
          aria-label={t('paginas.colombia.notas.campoNumero')}
          className="w-40 rounded-rebrand-sm border border-line-2 px-2 py-1 text-[14px]"
        />
        <input
          type="date"
          value={emitidaEm}
          onChange={(e) => setEmitidaEm(e.target.value)}
          aria-label={t('paginas.colombia.notas.campoData')}
          className="rounded-rebrand-sm border border-line-2 px-2 py-1 text-[14px]"
        />
        <button
          type="submit"
          disabled={registrar.isPending || !numero.trim()}
          className="rounded-rebrand-sm bg-forest px-3 py-1 text-[13px] font-bold text-white disabled:opacity-50"
        >
          {registrar.isPending
            ? t('paginas.colombia.notas.registrando')
            : t('paginas.colombia.notas.registrar')}
        </button>
        {registrar.isError && (
          <span className="text-[13px] text-red-700">{t('paginas.colombia.notas.erroAoRegistrar')}</span>
        )}
      </form>
    </li>
  );
}
