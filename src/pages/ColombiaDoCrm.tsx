import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AnalyticsNav from '@/components/AnalyticsNav';
import { Seo } from '@/components/Seo';
import { CabecalhoDoCrm } from '@/components/socios/CabecalhoDoCrm';
import {
  bimestreDe,
  bimestresAte,
  ivaDoBimestre,
  type Bimestre,
} from '@/components/socios/crm-colombia';
import { emReais, formatarMes } from '@/components/socios/crm-receita';
import { NotasDeExportacao } from '@/components/socios/NotasDeExportacao';
import { usePagamentosEmPeso } from '@/hooks/use-pagamentos-em-peso';
import { brtToday } from '@/utils/futebol-datas';

/** Quantos bimestres o seletor oferece: dois anos para trás. */
const BIMESTRES_NO_SELETOR = 12;

/**
 * Peso escrito com o código na frente, e não com "$": na mesma tela há valor em
 * reais, e "$" seria lido como dólar.
 */
function emPeso(valor: number): string {
  return `COP ${new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor)}`;
}

function chave(b: Bimestre): string {
  return `${b.ano}-${b.bimestre}`;
}

/**
 * A seção Colômbia: o que a declaração do IVA na DIAN precisa (#569).
 *
 * Seção própria do painel, e não um pedaço da ficha: a pergunta aqui não é
 * sobre uma pessoa, é sobre um período inteiro de vendas.
 */
export default function ColombiaDoCrm() {
  const { t } = useTranslation('socios');
  const pagamentos = usePagamentosEmPeso();

  const atual = useMemo(() => bimestreDe(brtToday()), []);
  const opcoes = useMemo(() => bimestresAte(atual, BIMESTRES_NO_SELETOR), [atual]);
  const [escolhido, setEscolhido] = useState<string>(chave(atual));
  const hoje = useMemo(() => brtToday(), []);
  // Os meses das notas: o corrente e os onze anteriores, do mais recente.
  const meses = useMemo(() => {
    const lista: string[] = [];
    let [ano, mes] = hoje.split('-').map(Number);
    for (let i = 0; i < 12; i++) {
      lista.push(`${ano}-${String(mes).padStart(2, '0')}`);
      mes -= 1;
      if (mes === 0) {
        mes = 12;
        ano -= 1;
      }
    }
    return lista;
  }, [hoje]);
  const [mesDasNotas, setMesDasNotas] = useState<string>(meses[0]);
  const bimestre = opcoes.find((b) => chave(b) === escolhido) ?? atual;

  const nomeDoBimestre = (b: Bimestre) =>
    t('paginas.colombia.bimestre.nome', {
      meses: t(`paginas.colombia.bimestre.meses.${b.bimestre}`),
      ano: b.ano,
    });

  const resumo =
    pagamentos.tipo === 'pronto'
      ? `${pagamentos.pagamentos.length} ${t('paginas.colombia.resumo')}`
      : pagamentos.tipo === 'erro'
        ? t('paginas.colombia.erro')
        : t('paginas.colombia.carregando');

  const iva = pagamentos.tipo === 'pronto' ? ivaDoBimestre(pagamentos.pagamentos, bimestre) : null;

  const linha = (rotulo: string, valor: string, destaque = false) => (
    <div className="flex items-baseline justify-between gap-4 border-t border-line-2 py-2 first:border-t-0">
      <span className={`text-[14px] ${destaque ? 'font-bold text-ink' : 'text-ink-2'}`}>{rotulo}</span>
      <span className={`tabular-nums text-[14px] ${destaque ? 'font-bold text-ink' : 'text-ink'}`}>{valor}</span>
    </div>
  );

  return (
    <>
      <Seo noindex title="CRM | Smart Betting" />
      <AnalyticsNav />

      <div className="theme-bolao min-h-screen bg-canvas text-ink">
        <CabecalhoDoCrm resumo={resumo} />

        <div className="mx-auto max-w-3xl px-4 py-6">
          <p className="mb-4 text-[14px] text-ink-2">{t('paginas.colombia.introducao')}</p>

          <label className="mb-4 flex items-center gap-2 text-[14px] text-ink-2">
            {t('paginas.colombia.bimestre.rotulo')}
            <select
              value={escolhido}
              onChange={(e) => setEscolhido(e.target.value)}
              className="rounded-rebrand-sm border border-line-2 bg-white px-2 py-1 text-ink"
            >
              {opcoes.map((b) => (
                <option key={chave(b)} value={chave(b)}>
                  {nomeDoBimestre(b)}
                </option>
              ))}
            </select>
          </label>

          <section className="rounded-rebrand-md border border-line-2 bg-white px-4 py-3">
            <h2 className="mb-2 text-[15px] font-bold text-ink">{t('paginas.colombia.iva.titulo')}</h2>

            {pagamentos.tipo === 'erro' && (
              <p className="text-[14px] text-ink-2">{t('paginas.colombia.erro')}</p>
            )}
            {pagamentos.tipo === 'carregando' && (
              <p className="text-[14px] text-ink-2">{t('paginas.colombia.carregando')}</p>
            )}

            {iva && iva.semMovimento && (
              <p className="text-[14px] text-ink-2">{t('paginas.colombia.iva.semMovimento')}</p>
            )}

            {iva && !iva.semMovimento && (
              <div>
                {linha(t('paginas.colombia.iva.vendas'), String(iva.vendas))}
                {linha(t('paginas.colombia.iva.base'), emPeso(iva.base))}
                {linha(t('paginas.colombia.iva.iva'), emPeso(iva.iva))}
                {iva.estornos > 0 && linha(t('paginas.colombia.iva.estornos'), String(iva.estornos))}
                {iva.estornos > 0 && linha(t('paginas.colombia.iva.ivaEstornado'), emPeso(iva.ivaEstornado))}
                {linha(t('paginas.colombia.iva.ivaADeclarar'), emPeso(iva.ivaADeclarar), true)}
                {iva.saldoParaProximos > 0 &&
                  linha(t('paginas.colombia.iva.saldo'), emPeso(iva.saldoParaProximos))}
                {linha(t('paginas.colombia.iva.recebido'), emReais(iva.recebidoEmReais))}
              </div>
            )}

            <p className="mt-3 text-[12px] text-ink-2">{t('paginas.colombia.iva.borda')}</p>
          </section>

          <label className="mt-8 flex items-center gap-2 text-[14px] text-ink-2">
            {t('paginas.colombia.notas.mes')}
            <select
              value={mesDasNotas}
              onChange={(e) => setMesDasNotas(e.target.value)}
              className="rounded-rebrand-sm border border-line-2 bg-white px-2 py-1 text-ink"
            >
              {meses.map((m) => (
                <option key={m} value={m}>
                  {formatarMes(m)}
                </option>
              ))}
            </select>
          </label>

          {pagamentos.tipo === 'pronto' && (
            <NotasDeExportacao pagamentos={pagamentos.pagamentos} mes={mesDasNotas} hoje={hoje} />
          )}
        </div>
      </div>
    </>
  );
}
