import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { fmtOdd } from '@/utils/formato';
import { Link } from 'react-router-dom';
import { Zap, ArrowRight, Check, AlertTriangle, Lock } from 'lucide-react';
import { rotuloEmTitulo } from '@/utils/futebol-estado-da-premissa';
import AnalyticsNav from '@/components/AnalyticsNav';
import { Seo } from '@/components/Seo';
import { Skeleton } from '@/components/ui/skeleton';
import { useFaixaDeAcesso } from '@/hooks/use-faixa-de-acesso';
import { useFutebolFixturesMulti, useFutebolValueBoard, useFutebolValueHistory, useFutebolAlertedPicks, useFutebolFixtureReasonContract, useFutebolAccess, useVitrine, useFutebolCompetitions, useJogosComPlacarFresco } from '@/hooks/use-futebol-data';
import FutebolDayStepper, { ALTURA_DA_PILULA } from '@/components/FutebolDayStepper';
import { CartaoBloqueado, FutebolAccessBanner, ValorBloqueado } from '@/components/futebol/FutebolGate';
import { linhaBloqueada } from '@/utils/futebol-bloqueio';
import { AjudaCampo } from '@/components/futebol/AjudaCampo';
import { useCopyDoFutebol } from '@/hooks/use-copy-do-futebol';
import { getFutebolTeamLogoUrl } from '@/utils/futebol-logos';
import { fixtureScopesFor } from '@/utils/futebol-competitions';
import { LigaCrest } from '@/components/futebol/LigaCrest';
import { VerAnaliseCTA } from '@/components/futebol/VerAnaliseCTA';
import {
  groupBoardByFixture,
  faixaBadgeCls, faixaTone, topEvidencia, chancePct, ehDestaque, compararOportunidades, escalaDeExibicao,
} from '@/utils/futebol-score';
import type { FutebolValueBoardRow, FutebolFixture } from '@/services/futebol-data.service';
import OnboardingTour from '@/components/onboarding/OnboardingTour';
import { useOnboardingTour } from '@/components/onboarding/useOnboardingTour';
import { FUTEBOL_TOUR_ID, makeFutebolSteps } from '@/components/onboarding/tours';
import { DemoRibbon, DemoBadge } from '@/components/onboarding/DemoRibbon';
import { makeDemoAgenda } from '@/components/onboarding/demo/futebol';
import { useDemoFutebolBoard } from '@/components/onboarding/demo/use-demo-futebol';
// Aritmética de fuso vem de um lugar só. As cópias locais que existiam aqui
// eram idênticas às de futebol-datas.ts, e duas cópias da mesma conta de fuso é
// como se erra fuso — foi por isso que Oportunidades removeu as dela no PR #259.
import { formatadorDeData, SAO_PAULO_TZ, parseUtc, brtDateStr, brtDayOf, fmtTime, isFinished, addDays } from '@/utils/futebol-datas';
import { mergeBoardAndHistory } from '@/utils/futebol-history';
import { selecionarJogosDaGrade } from '@/utils/futebol-grade-de-jogos';
import { hrefDaSaida } from '@/utils/futebol-links';
import {
  idDaOportunidade,
  jogoClicado,
  oportunidadeExibida,
  propsDaOportunidade,
} from '@/lib/analytics';
import {
  reiniciarImpressoes,
  useImpressaoDeOportunidade,
} from '@/hooks/use-impressao-de-oportunidade';
import { oportunidadesDoDia, type OppLike } from '@/utils/futebol-registradas';
import { estadoDosMotivos, explicacaoDaLeitura, type MotivoExibivel as Motivo } from '@/utils/futebol-motivos';
import { ladoDaSaida } from '@/utils/futebol-evidencias';
import { useNow } from '@/hooks/use-now';
import { comDia, useDiaNaUrl } from '@/hooks/use-dia-na-url';
import { localeAtivo, RELOGIO_DE_24H } from '@/utils/idioma-ativo';
// Quantos dias futuros (com jogos) o navegador mostra — janela curta, não a temporada toda.
const DAY_WINDOW = 8;

function fmtDayTime(raw: string | null): string {
  const d = parseUtc(raw);
  if (!d) return '—';
  const s = formatadorDeData(localeAtivo(), { timeZone: SAO_PAULO_TZ, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', hourCycle: RELOGIO_DE_24H, minute: '2-digit' }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmtTodayHeader(d: Date): string {
  const s = formatadorDeData(localeAtivo(), { timeZone: SAO_PAULO_TZ, weekday: 'long', day: '2-digit', month: 'long' }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function crestInitials(name: string): string {
  return name.replace(/[^A-Za-zÀ-ÿ\s]/g, '').trim().slice(0, 3).toUpperCase() || '?';
}
function Crest({ teamId, name, size = 24 }: { teamId: number; name: string; size?: number }) {
  const [err, setErr] = useState(false);
  const logo = getFutebolTeamLogoUrl(teamId);
  if (logo && !err) return <img src={logo} alt={name} onError={() => setErr(true)} style={{ width: size, height: size }} className="object-contain shrink-0" loading="lazy" />;
  return <div style={{ width: size, height: size }} className="rounded-full bg-canvas-2 border border-line grid place-items-center text-[9px] font-bold text-ink-2 shrink-0">{crestInitials(name)}</div>;
}


const CARD = 'bg-white border border-line rounded-rebrand-md';
const LABEL = 'text-[10px] uppercase tracking-[0.16em] font-semibold text-ink-3';

// ── KPI ───────────────────────────────────────────────────
// `value` aceita nó, e não só texto: desde o bloqueio, Faixa Alta e Melhor valor
// mostram um cadeado no lugar do número — imprimir "0" e "—" ali afirmaria sobre
// o dia algo que a tela, sem acesso, não sabe.
function Kpi({ label, value, sub, tone = 'ink', anchor }: { label: string; value: ReactNode; sub: string; tone?: 'ink' | 'green' | 'amber'; anchor?: boolean }) {
  const color = anchor ? 'text-amber-2' : tone === 'green' ? 'text-forest' : tone === 'amber' ? 'text-amber-2' : 'text-ink';
  return (
    <div className="rounded-rebrand-md p-4" style={anchor
      ? { background: '#fef7df', border: '1px solid #fde68a' }
      : { background: '#fff', border: '1px solid var(--line)' }}>
      <div className={LABEL}>{label}</div>
      <div className={`text-2xl md:text-[28px] font-bold tabular-nums leading-none mt-2 ${color}`}>{value}</div>
      <div className="text-[11px] mt-1.5 text-ink-3">{sub}</div>
    </div>
  );
}

// Número do hero (Chance / Odd / Se paga em)
function HeroStat({ label, value, dark, ajuda }: { label: string; value: string; dark?: boolean; ajuda?: string }) {
  return (
    <div>
      <div className="text-[9px] uppercase tracking-[0.14em] font-semibold" style={{ color: dark ? 'rgba(255,255,255,0.5)' : undefined }}>
        {ajuda
          ? <AjudaCampo rotulo={label} titulo={label} texto={ajuda} escuro={dark} />
          : <span className={dark ? '' : 'text-ink-3'}>{label}</span>}
      </div>
      <div className={`text-[20px] font-bold tabular-nums leading-none mt-1 ${dark ? '' : 'text-ink'}`}>{value}</div>
    </div>
  );
}

// ── Hero: melhor oportunidade do dia — 3 colunas (pick · por quê · confiab). ─
// Alta = gradiente forest (texto branco); Média = card claro com acento âmbar.
function TopValueHero({ o, to, favor, contra, textoScore, carregandoMotivos = false, aoClicar }: { o: FutebolValueBoardRow; to: string; favor: Motivo[]; contra: Motivo[]; textoScore: string; carregandoMotivos?: boolean; aoClicar?: () => void }) {
  const { t } = useTranslation('futebol');
  const copy = useCopyDoFutebol();
  const pick = copy.pick(o, o.home_team_name, o.away_team_name);
  const ev = topEvidencia(o.evidencias);
  const d = true; // hero sempre no fundo forest (mockup); a faixa vai no selo, não na cor do card
  const chance = chancePct(o.prob_justa_fechamento);
  const estado = estadoDosMotivos(favor, contra, carregandoMotivos);
  // A frase do "por quê" já teve DOIS textos, escolhidos pelo sinal da diferença
  // para o preço justo: um afirmava valor, o outro admitia que o preço estava
  // abaixo do justo e devolvia o assunto para o cenário.
  //
  // Com a vantagem fora da tela (#519) sobra um texto só, e é o segundo — ele
  // nunca dependeu do número para se sustentar. Manter o primeiro afirmaria uma
  // vantagem que a tela não mostra mais, e o leitor não teria como conferir.
  const forte = d ? 'text-white' : 'text-ink';
  // `Trans`, e não concatenação: o negrito cai no meio da frase, e em outro
  // idioma ele cai em outro lugar. Quem decide onde é o catálogo.
  const porque = chance != null
    ? (
      <Trans
        t={t}
        i18nKey="hoje.destaque.porqueComChance"
        values={{ chance, odd: fmtOdd(o.best_odd) }}
        components={[<b className={forte} key="chance" />, <b className={forte} key="odd" />]}
      />
    )
    : (
      <Trans
        t={t}
        i18nKey="hoje.destaque.porqueSemChance"
        values={{ odd: fmtOdd(o.best_odd), limiar: Math.round(100 / o.best_odd) }}
        components={[<b className={forte} key="odd" />, <b className={forte} key="limiar" />]}
      />
    );

  return (
    <div className={`rounded-2xl overflow-hidden relative ${d ? 'text-white' : 'bg-white border border-line border-l-4 border-l-amber'}`}
      style={d ? { background: 'linear-gradient(135deg, #0a3d2e 0%, #08321f 60%, #051f12 100%)' } : undefined}>
      {d && <div className="absolute top-0 right-0 w-[320px] h-[320px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.16), transparent 70%)', transform: 'translate(90px,-90px)' }} />}
      <div className="relative px-6 md:px-8 py-7 grid md:grid-cols-12 gap-6 md:gap-8">

        {/* Esquerda — identidade do pick + CTA */}
        <div className="md:col-span-4 flex flex-col">
          <span className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-[10px] uppercase tracking-[0.18em] font-bold w-fit ${d ? '' : 'bg-amber/15 text-amber-2 border border-amber/30'}`}
            style={d ? { background: '#fbbf24', color: '#1a1d1a' } : undefined}>
            {/* UM nome só, e ele não fala de preço.
                O selo alternava entre "Melhor valor do dia" e "Destaque do
                dia" conforme o sinal da vantagem, pelo motivo certo: com a
                linha pagando abaixo do justo, prometer valor no selo é mentir
                com o número negativo logo ao lado. O preço, porém, não é o que
                põe a linha aqui em cima — quem ordena é o Score. "Melhor
                oportunidade do dia" é verdade nos dois casos.

                A ressalva sobre o preço morava na frase do porquê, que trocava
                de texto conforme o sinal. Com o valor fora da tela (#519) sobrou
                um texto só, e ele diz o mesmo de outro jeito: o que sustenta a
                leitura é o cenário, não o preço. */}
            <Zap className="w-3 h-3" /> {t('hoje.destaque.selo')}
          </span>
          <div className={`text-[11px] uppercase tracking-[0.16em] font-semibold mt-5 ${d ? 'text-white/50' : 'text-ink-3'}`}>{copy.mercadoLongo(o.market)} · {copy.competicao(o.competition)}</div>
          <div className={`text-[28px] md:text-[32px] font-bold tracking-tight leading-[1.1] mt-2 ${d ? '' : 'text-ink'}`}>{pick}</div>
          {/* No celular a data desce para a própria linha. Tudo numa fileira só,
              os nomes quebravam no meio e o escudo do visitante ficava órfão
              entre 'Bournemouth ×' e 'Everton'. No desktop cabe e segue inline. */}
          <div className={`text-[13px] mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5 ${d ? 'text-white/70' : 'text-ink-2'}`}>
            <span className="flex items-center gap-1.5">
              <Crest teamId={o.home_team_id} name={o.home_team_name} size={18} />
              <span>{o.home_team_name} × {o.away_team_name}</span>
              <Crest teamId={o.away_team_id} name={o.away_team_name} size={18} />
            </span>
            <span className="opacity-70"><span className="hidden sm:inline">· </span>{fmtDayTime(o.kickoff_utc)}</span>
          </div>
          <Link to={to} onClick={aoClicar} className={`h-11 px-5 mt-5 w-fit rounded-md text-[13px] font-semibold inline-flex items-center gap-2 ${d ? '' : 'bg-ink text-canvas hover:bg-ink-2'} transition`}
            style={d ? { background: '#fbbf24', color: '#1a1d1a' } : undefined}>
            {t('hoje.destaque.abrirAnalise')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Meio — o que sustenta e o que pesa contra.

            Antes era uma frase sobre chance e odd. Ela repetia os números da
            coluna da direita e não dava argumento nenhum: as premissas do jogo
            é que explicam a leitura, e são elas que a tela de detalhe mostra.
            Vêm do mesmo contrato do backend, então as duas telas concordam. */}
        <div className="md:col-span-5 flex flex-col gap-4">
          {estado === 'motivos' && favor.length > 0 && (
            <div>
              <div className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${d ? 'text-white/50' : 'text-ink-3'}`}>{t('motivos.aFavor')}</div>
              <ul className="mt-2 flex flex-col gap-1.5">
                {favor.map((m) => (
                  <li key={m.slug} className={`flex items-start gap-2 text-[14px] leading-snug ${d ? 'text-white/90' : 'text-ink'}`}>
                    <Check className={`w-4 h-4 mt-0.5 shrink-0 ${d ? 'text-emerald-300' : 'text-status-success'}`} />
                    <span>{m.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {estado === 'motivos' && contra.length > 0 && (
            <div>
              {/* "Não atingiu o corte", e não "Contra" (#351): o que o backend agrupa
                  ali são premissas DO PRÓPRIO LADO da saída que ficaram aquém —
                  num Under 3,5 vieram quatro em favor e uma em contra, e o Under
                  tem exatamente cinco. O rótulo antigo afirmava um sinal
                  apontando para o outro lado, e ele não existe. */}
              <div className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${d ? 'text-white/50' : 'text-ink-3'}`}>
                {rotuloEmTitulo('nao_atingiu_o_corte')}
              </div>
              <ul className="mt-2 flex flex-col gap-1.5">
                {contra.map((m) => (
                  <li key={m.slug} className={`flex items-start gap-2 text-[14px] leading-snug ${d ? 'text-white/70' : 'text-ink-2'}`}>
                    {/* Círculo vazio, e não o triângulo de alerta: a premissa foi
                        avaliada e ficou aquém, o que é ausência de sinal — não é
                        risco. O triângulo lia como "cuidado com esta aposta". */}
                    <span
                      className="block w-3 h-3 mt-1 shrink-0 rounded-full border-[1.5px]"
                      style={{ borderColor: d ? 'rgba(255,255,255,.35)' : '#c0b79f' }}
                    />
                    <span>{m.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Enquanto os motivos não chegam, esqueleto — e NÃO o texto do
              "Por quê". Os motivos vêm de uma segunda consulta que só começa
              depois de o destaque ser escolhido, então a lista vazia acontece
              sempre por alguns instantes; mostrar o fallback ali fazia a tela
              trocar de conteúdo na cara do usuário.
              As duas barras têm a altura de linha do parágrafo que substituem
              (17px e 19px vezes o leading de 1,4), para a troca não pular o
              layout. */}
          {estado === 'carregando' && (
            <div>
              <div className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${d ? 'text-white/50' : 'text-ink-3'}`}>{t('motivos.porque')}</div>
              <div className="mt-2 flex flex-col gap-2" aria-hidden>
                <Skeleton className={`h-[24px] md:h-[27px] w-full ${d ? 'bg-white/15' : 'bg-canvas-2'}`} />
                <Skeleton className={`h-[24px] md:h-[27px] w-3/4 ${d ? 'bg-white/15' : 'bg-canvas-2'}`} />
              </div>
            </div>
          )}

          {estado === 'sem_motivos' && (
            <div>
              <div className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${d ? 'text-white/50' : 'text-ink-3'}`}>{t('motivos.porque')}</div>
              <p className={`text-[17px] md:text-[19px] leading-[1.4] font-medium tracking-tight mt-2 ${d ? 'text-white/95' : 'text-ink'}`} style={{ textWrap: 'pretty' }}>{porque}</p>
            </div>
          )}
        </div>

        {/* Direita — Score + números */}
        {/* A divisória é do layout de DUAS colunas. No celular elas viram uma
            pilha, e a borda sobrava como um risco solto ao lado do Score. Ela
            era estilo inline, que não aceita breakpoint — virou classe md:. */}
        <div className={`md:col-span-3 flex flex-col justify-between md:pl-6 md:border-l ${d ? 'md:border-white/10' : 'md:border-line'}`}>
          <div>
            <AjudaCampo rotulo={t('numeros.score')} titulo={t('numeros.score')} texto={textoScore} escuro={d} />
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className={`text-[56px] md:text-[64px] font-bold tabular-nums leading-none ${d ? '' : 'text-amber-2'}`} style={d ? { color: '#fbbf24' } : undefined}>{o.score}</span>
              <span className={`text-[16px] ${d ? 'text-white/40' : 'text-ink-3'}`}>/100</span>
            </div>
            <span className={`inline-flex items-center gap-1.5 mt-2 px-2 h-6 rounded text-[10px] uppercase tracking-[0.14em] font-bold ${d ? '' : 'bg-amber/15 text-amber-2'}`}
              style={d ? { background: 'rgba(220,239,226,0.15)', color: '#dcefe2' } : undefined}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: d ? '#fbbf24' : 'var(--amber)' }} />{t('hoje.destaque.faixa', { faixa: copy.palavraDaFaixa(o.faixa) })}
            </span>
            {/* Os dois numa linha só: eles são a mesma leitura — a chance
                estimada e o preço — e lidos em sequência dizem mais do que
                empilhados. Eram três, e a diferença entre os dois saiu (#519). */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 mt-5">
              {chance != null && <HeroStat label={t('numeros.chance')} value={`${chance}%`} dark={d} ajuda={copy.textoDaChance()} />}
              <HeroStat label={t('numeros.odd')} value={fmtOdd(o.best_odd)} dark={d} ajuda={copy.textoDaOdd()} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Card de oportunidade ───────────────────────────────────
function OppCard({ o, to, aoClicar, aoAparecer }: { o: FutebolValueBoardRow; to: string; aoClicar?: () => void; aoAparecer?: () => void }) {
  const { t } = useTranslation('futebol');
  const copy = useCopyDoFutebol();
  const pick = copy.pick(o, o.home_team_name, o.away_team_name);
  const chance = chancePct(o.prob_justa_fechamento);
  // O gancho é chamado AQUI, e não no pai: hook não roda dentro de `.map`, e o
  // que se observa é este cartão. O pai só diz o que fazer quando ele aparece.
  const refDeImpressao = useImpressaoDeOportunidade({ chave: idDaOportunidade(o), aoAparecer });
  return (
    // `flex-col` + `h-full`, e não `block`: no grid os cartões já esticavam
    // para a mesma altura, mas o conteúdo parava onde acabava, e uma aposta que
    // quebra em duas linhas ("Mais de 2,5 gols" contra o nome de dois times
    // longos) empurrava só o botão dela. Com o botão em `mt-auto`, a fileira
    // inteira termina na mesma linha.
    <Link ref={refDeImpressao} to={to} onClick={aoClicar} className={`${CARD} group flex h-full flex-col p-4 text-left hover:shadow-sm hover:border-line-2 transition w-full min-w-0`}>
      {/* O cartão é de DUAS COLUNAS, e a da esquerda leva o texto inteiro —
          etiquetas, competição, aposta, times e data.

          Foi a segunda tentativa. Na primeira só as etiquetas e a competição
          ficavam aqui, e a aposta vinha depois da linha inteira: como a coluna
          da direita passou a ter quatro alturas (rótulo, Score de 26px, chance e
          odd), a linha herdava a altura dela e a aposta começava lá embaixo, com
          um vão de uma linha e meia no meio do cartão. Com o texto todo de um
          lado, cada coluna tem a própria altura e não há vão nenhum. */}
      <div className="flex items-start justify-between gap-3 sm:grow">
        <div className="min-w-0">
          {/* ⚠️ AS ETIQUETAS PRECISAM PODER DESCER DE LINHA. Elas não quebram
              nem truncam, então sozinhas sustentam a largura mínima do cartão —
              e o cartão é item de grade, que sem `min-w-0` faz a COLUNA crescer
              até caber. A 320px a coluna ficava com 310px dentro de uma grade de
              273px e a página passava a rolar na horizontal.

              Em português já acontecia, de leve. O espanhol escancarou: com
              "Probabilidad" e "Cuota" no lugar de "Chance" e "Odd", a coluna da
              direita vai de 84px para 119px e o mínimo do cartão sobe para
              345px. */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-1.5 h-5 inline-flex items-center rounded text-[10px] font-semibold uppercase tracking-[0.1em] bg-canvas-2 text-ink-2">{copy.mercadoLongo(o.market)}</span>
            <span className={`px-1.5 h-5 inline-flex items-center rounded text-[10px] font-bold uppercase tracking-[0.1em] ${faixaBadgeCls(o.faixa)}`}>{copy.palavraDaFaixa(o.faixa)}</span>
          </div>
          {/* Mesma métrica da linha dos times logo abaixo — escudo de 16,
              o mesmo vão, o mesmo corpo de 12px — para os dois nomes começarem
              na mesma coluna. Com 14px o escudo da liga desalinhava do escudo
              do time por 2px, e duas linhas seguidas quase alinhadas leem pior
              do que duas linhas claramente diferentes. */}
          <div className="flex items-center gap-1.5 mt-2 min-w-0 text-[12px] text-ink-3">
            <LigaCrest slug={o.competition} size={16} />
            <span className="truncate">{copy.competicao(o.competition)}</span>
          </div>
          <div className="text-[16px] font-semibold tracking-tight mt-2 text-ink">{pick}</div>
          <div className="flex items-center gap-1.5 text-[12px] mt-1 text-ink-3 min-w-0">
            <Crest teamId={o.home_team_id} name={o.home_team_name} size={16} />
            <span className="truncate">{o.home_team_name} × {o.away_team_name}</span>
            <Crest teamId={o.away_team_id} name={o.away_team_name} size={16} />
          </div>
          {/* A data desceu para a linha de baixo (#519). Ela dividia a linha com
              os nomes dos times, e num confronto de nomes longos era ela ou o
              nome que perdia espaço — o `truncate` comia o nome para caber a
              hora. */}
          <div className="text-[12px] mt-1 text-ink-3">{fmtDayTime(o.kickoff_utc)}</div>
        </div>
        {/* Chance e Odd moram AQUI, embaixo do Score, e não numa faixa no pé do
            cartão. Eram três números lado a lado lá embaixo; com a saída do
            valor (#519) sobraram dois, e duas colunas onde cabiam três abriam um
            vão no meio do cartão. Empilhados sob o Score eles viram ficha
            técnica da leitura — que é o papel deles — e o cartão encurta. */}
        <div className="text-right shrink-0">
          <div className="text-[9px] uppercase tracking-[0.14em] font-semibold text-ink-3">{t('numeros.score')}</div>
          <div className="text-[26px] font-bold tabular-nums tracking-tight leading-none mt-0.5 text-forest">{o.score}</div>
          <div className="mt-2.5 grid gap-1">
            {/* Rótulo à esquerda, número à direita, como a tabelinha da bancada:
                os valores alinham numa coluna só. */}
            <div className="flex items-baseline justify-end gap-2">
              <span className="text-[9px] uppercase tracking-[0.14em] font-semibold text-ink-3">{t('numeros.chance')}</span>
              <span className="text-[13px] font-bold tabular-nums text-ink">{chance != null ? `${chance}%` : '—'}</span>
            </div>
            <div className="flex items-baseline justify-end gap-2">
              <span className="text-[9px] uppercase tracking-[0.14em] font-semibold text-ink-3">{t('numeros.odd')}</span>
              <span className="text-[13px] font-bold tabular-nums text-ink">{fmtOdd(o.best_odd)}</span>
            </div>
          </div>
        </div>
      </div>
      {/* O `sm:grow` está na LINHA das duas colunas, acima: ela estica e ocupa a
          sobra, e é o que mantém os botões da fileira terminando na mesma
          altura. No botão não serve — margem `auto` não convive com uma margem
          mínima, e resolver com padding no botão come o texto por dentro e o
          derruba do centro. Foi assim que ele subiu torto para a homologação. */}
      <VerAnaliseCTA className="mt-3" />
    </Link>
  );
}

// ── Linha de jogo (rail) ───────────────────────────────────
function GameRailRow({ f, best, to, locked, aoClicar }: { f: FutebolFixture & { competition?: string }; best: FutebolValueBoardRow | null; to: string; locked?: boolean; aoClicar?: () => void }) {
  const { t } = useTranslation('futebol');
  const finished = isFinished(f.status_short);
  return (
    <Link to={to} onClick={aoClicar} style={finished ? { background: 'var(--canvas-2)' } : undefined} className="w-full flex items-center gap-2.5 px-4 py-3 border-t border-line first:border-t-0 hover:bg-canvas-2 transition text-left">
      <span className={`w-10 text-[11px] font-semibold tabular-nums shrink-0 ${finished ? 'text-ink-3 uppercase tracking-wide' : 'text-ink-2'}`}>{finished ? t('estado.fimMinusculo') : fmtTime(f.kickoff_utc)}</span>
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <Crest teamId={f.home_team_id} name={f.home_team_name} size={20} />
        <span className={`text-[13px] truncate ${finished ? 'text-ink-2' : 'text-ink'}`}>{f.home_team_name}</span>
        {finished ? (
          <span className="text-[12px] font-semibold text-ink tabular-nums px-1 shrink-0">{f.goals_home ?? '-'} <span className="text-ink-3">×</span> {f.goals_away ?? '-'}</span>
        ) : (
          <span className="text-[10px] text-ink-3 px-0.5">x</span>
        )}
        <Crest teamId={f.away_team_id} name={f.away_team_name} size={20} />
        <span className={`text-[13px] truncate ${finished ? 'text-ink-2' : 'text-ink'}`}>{f.away_team_name}</span>
      </div>
      {best && !locked && !linhaBloqueada(best) ? (
        <span className={`text-[10px] font-bold rounded px-1.5 py-0.5 shrink-0 tabular-nums ${faixaBadgeCls(best.faixa)}`} title={t('hoje.grade.tituloScore')}>{best.score}</span>
      ) : null}
    </Link>
  );
}

export default function FutebolHoje() {
  const { t } = useTranslation('futebol');
  const copy = useCopyDoFutebol();
  // UM instante para a tela inteira, e ele anda: o seletor de dias, o corte de
  // "já começou" e a janela do calendário têm que concordar sobre que horas são.
  const agora = useNow();
  const todayStr = brtDateStr(new Date(agora));
  const { data: catalog } = useFutebolCompetitions();
  // As ligas saem do catálogo do mart, não de uma lista escrita à mão (#323).
  // Pedir o calendário pela lista fixa deixava pick publicado em liga de fora
  // sem fixture — e sem fixture não há horário, placar nem liquidação: a linha
  // aparecia na tela e era incapaz de fechar. Medido em produção em 02/09/2026:
  // 5 dos 23 picks dos últimos 90 dias estavam em ligas de fora.
  //
  // A temporada também sai da janela em vez de cravada. O comentário que estava
  // aqui defendia cravar 2026 alegando que esta tela só olha o dia corrente —
  // ela olha até DAY_WINDOW dias à frente, e manter a mesma regra dos dois lados
  // custa menos que uma exceção que precisa ser defendida a cada leitura.
  const janelaDeFixtures = useMemo(
    () => ({ from: todayStr, to: addDays(todayStr, DAY_WINDOW) }),
    [todayStr],
  );
  const fixtureScopes = useMemo(
    () => fixtureScopesFor(catalog, janelaDeFixtures, Number(todayStr.slice(0, 4))),
    [catalog, janelaDeFixtures, todayStr],
  );
  const { data: allGames, isLoading: lFix } = useFutebolFixturesMulti(fixtureScopes);
  const { data: boardRows, isLoading: l3 } = useFutebolValueBoard();
  // DOIS dias, não os 30 do painel. A régua desta tela só oferece hoje e os
  // dias POR VIR (ver o memo `days` abaixo), e a RPC do histórico corta em
  // `kickoff < now()` no banco: dia futuro não tem foto do apito, e dia passado
  // a tela não mostra. Dos 30 dias que ela pedia, portanto, usava 1 — e os
  // outros 29 eram 1,5 MB baixados para serem descartados, numa consulta que
  // oscilava entre 0,9 e 4,4 segundos e às vezes estourava em HTTP 500.
  //
  // ⚠️ E por que 2, se ela usa 1? Por causa da MEIA-NOITE. O `brtToday()` que
  // monta a janela lê o relógio de verdade, enquanto a fusão do
  // `mergeBoardAndHistory` anda pelo `useNow`, de minuto em minuto. Na virada
  // do dia existe uma janela de até 60 segundos em que a consulta já pede D+1 e
  // a tela ainda pensa em D — e, como o board já expurgou o jogo encerrado, as
  // oportunidades de D ficariam sem fonte nenhuma. Pedir ontem junto custa o
  // mesmo (foram 198ms nas duas medições) e fecha o buraco.
  //
  // O painel de Oportunidades continua pedindo 30, e ali é legítimo: a régua
  // dele navega o passado de verdade.
  const { data: histRows, isLoading: lHist } = useFutebolValueHistory(2);
  const { data: alertedRaw, isLoading: lReg } = useFutebolAlertedPicks();
  // `ocultos` — a lista de mercados fora da vitrine HOJE — saiu daqui com a
  // #490: quem filtra a registrada agora é `oportunidadesDoDia`, pela vitrine
  // COM DATA. A home não tem mais uso para a versão sem data.
  const { vitrine, limiares, isLoading: lVitrine } = useVitrine();
  // O acesso ENTRA no gate: enquanto ele não chega, `locked` é verdadeiro e o
  // conteúdo renderiza borrado, desborrando quando a resposta volta. Para quem
  // paga, isso é o mesmo defeito do card de motivos, num lugar diferente.
  const { data: access, isLoading: lAccess } = useFutebolAccess();
  // Uma impressão por oportunidade a cada CARREGAMENTO da página. A memória
  // vive no módulo do gancho, então quem a zera é a página ao montar — trocar
  // o dia ou um filtro não conta de novo, mas voltar à tela conta.
  useEffect(() => reiniciarImpressoes(), []);
  // A vitrine entra no gate: sem ela a lista renderiza sem filtro e o mercado
  // escondido aparece por um instante antes de sumir (#324).
  const loading = lFix || l3 || lHist || lReg || lVitrine || lAccess;
  const futebolTour = useOnboardingTour(FUTEBOL_TOUR_ID, { enabled: !loading });
  const isDemo = futebolTour.run; // durante o tour, preenche a tela com exemplo
  // A demonstração HERDA a escala do produto (#333). Ela é derivada do board
  // REAL, e não das linhas da própria demo — senão o tour anuncia a régua que
  // ele mesmo inventou, que era o defeito.
  const locked = isDemo ? false : !access?.unlocked;

  const acessoDaFaixa = useFaixaDeAcesso(access);

  // O dia mora na URL: os atalhos daqui levam o contexto junto, e quem estava
  // vendo amanhã para de cair em hoje ao clicar em "Ver todas".
  const [day, setDay] = useDiaNaUrl();

  // dias (BRT) com jogos ainda não começados — base da navegação por dias.
  // Limita aos próximos dias (não varre a temporada inteira do Brasileirão).
  const days = useMemo(() => {
    const now = agora;
    const hoje = brtDateStr(new Date(now));
    const set = new Set<string>();
    allGames.forEach((f) => {
      const d = parseUtc(f.kickoff_utc || f.date_utc);
      const t = d?.getTime();
      if (!d || t == null) return;
      const dia = brtDateStr(d);
      // HOJE fica no seletor o dia inteiro, mesmo depois de o último jogo entrar
      // em campo. Antes o dia só entrava se tivesse jogo por começar, e por volta
      // das 21h — quando o último começa — hoje sumia da lista e a tela pulava
      // sozinha para amanhã, com quem estava lendo junto.
      if (dia === hoje || (t > now && !isFinished(f.status_short))) set.add(dia);
    });
    return [...set].sort().slice(0, DAY_WINDOW);
  }, [allGames, agora]);
  const selectedDay = (day && days.includes(day)) ? day : (days.includes(todayStr) ? todayStr : days[0] ?? todayStr);
  const selectedDate = new Date(`${selectedDay}T12:00:00Z`);
  const isToday = selectedDay === todayStr;

  // oportunidades (value rows) do dia selecionado, ainda não começadas. O Score já
  // vem pronto do backend (fact_value_opportunities); aqui só filtramos e ranqueamos.
  // TODAS as oportunidades do dia, tenham os jogos começado ou não. Esta tela é
  // o retrato do dia, e antes ela escondia o que já tinha entrado em campo: numa
  // noite de sábado com sete oportunidades publicadas, mostrava zero.
  //
  // Quem quiser só o que ainda dá para acompanhar tem o filtro na tela de
  // Oportunidades.
  // MESMA fonte da tela de Oportunidades, de propósito: as duas telas falam da
  // mesma lista, e divergir aqui seria o produto contando duas histórias.
  // A regra da fusão vive em futebol-history.ts, testada.
  //
  // O que mudou foi tirar o corte de "só jogo que ainda não começou", que era
  // exclusivo desta tela: ele zerava a home toda noite, num dia que teve
  // oportunidades. Quem quer só o que dá para acompanhar tem o filtro no painel.
  const valueRows = useMemo(
    () => mergeBoardAndHistory(boardRows ?? [], histRows ?? [], agora, vitrine, limiares),
    [boardRows, histRows, agora, vitrine, limiares],
  );
  // As oportunidades REGISTRADAS entram aqui pelo mesmo motivo que entram no
  // painel: elas existiram no dia e o board não as tem mais, porque o mart é
  // full-refresh. Sem elas a home mostrava três num dia de seis, e as duas telas
  // contavam histórias diferentes do mesmo dia.
  // A home mostra o dia corrente, então aqui a vitrine (#324) vale sem exceção:
  // não há linha de dia passado a preservar como registro.
  const registradasAll = useMemo(
    () =>
      (alertedRaw ?? []).filter(
        // ⚠️ O filtro de mercado oculto SAIU daqui (#490). Ele era a regra do
        // PRESENTE, sem data, e agora `oportunidadesDoDia` aplica a versão com
        // data — a mesma que o board e o histórico usam. Manter os dois deixaria
        // duas metades da mesma regra em arquivos diferentes, que é o defeito
        // que esta função foi criada para matar.
        (a) => !!a.market && !!a.outcome,
      ),
    [alertedRaw],
  );
  const fixturePorId = useMemo(() => {
    const m = new Map<number, FutebolFixture>();
    (allGames ?? []).forEach((f) => m.set(f.fixture_id, f));
    return m;
  }, [allGames]);

  const dayRows = useMemo<OppLike[]>(
    () => oportunidadesDoDia({
      // A lista inteira: quem recorta por dia é `oportunidadesDoDia`. Recortar
      // aqui também deixaria a mesma regra viva em dois lugares — que é o que
      // esta mudança existe para acabar.
      doBoard: valueRows,
      registradas: registradasAll,
      dia: selectedDay,
      fixturePorId,
      // A registrada passa pelas mesmas regras do board e do histórico (#490),
      // avaliadas na data do ENVIO. Vai nas DUAS telas: esta função existe para
      // a home e o painel mostrarem a mesma lista, e passar só numa delas as
      // faria divergir de novo.
      vitrine,
      limiares,
      agoraMs: agora,
    }),
    [valueRows, selectedDay, registradasAll, fixturePorId, vitrine, limiares, agora],
  );

  // A demonstração herda a escala do produto (#333). A janela passada aqui é a
  // MESMA que a tela exibe: herdar de outra faz o tour anunciar uma régua e a
  // legenda ao lado dele anunciar outra, que é o defeito inteiro de volta.
  // O dia vai junto: a régua de datas manda também na demonstração, senão os
  // cartões do tour trazem 10/08/2025 embaixo de uma barra marcando hoje.
  const demoBoard = useDemoFutebolBoard(dayRows, selectedDay);

  // Os blocos visuais precisam de Score e faixa para existir. A oportunidade
  // registrada ANTES da migration 091 não guardou esses números, então ela conta
  // no total do dia — que é o que o painel também conta — mas não vira card com
  // número inventado.
  // ⚠️ `edge` SAIU desta guarda com o #519, e a saída é o conserto de uma
  // arbitrariedade, não uma frouxidão nova. A tela exigia vantagem gravada para
  // montar o destaque e os cartões desde quando ela era desenhada neles; agora
  // ninguém a desenha, e continuar exigindo-a deixaria uma linha com Score,
  // faixa e chance de fora por um campo que a página não lê mais — sem erro,
  // sem aviso, só a oportunidade sumindo da home.
  const comNumeros = useMemo(
    () => dayRows.filter(
      (r): r is FutebolValueBoardRow =>
        r.score != null && r.faixa != null && r.prob_justa_fechamento != null,
    ),
    [dayRows],
  );

  // melhor oportunidade por jogo, ordenado por Score
  const board = useMemo(() => groupBoardByFixture(comNumeros), [comNumeros]);
  const bestByFixture = useMemo(() => {
    const m = new Map<number, FutebolValueBoardRow>();
    if (isDemo) { demoBoard.forEach((r) => m.set(r.fixture_id, r)); return m; }
    board.forEach((bf) => m.set(bf.fixtureId, bf.best));
    return m;
  }, [board, isDemo, demoBoard]);

  // agenda do dia selecionado (inclui já iniciados, pra contexto da grade)
  const dayGames = useMemo(() => {
    return allGames
      .filter((f) => {
        const d = parseUtc(f.kickoff_utc || f.date_utc);
        return d ? brtDateStr(d) === selectedDay : false;
      })
      .sort((a, b) => (parseUtc(a.kickoff_utc)?.getTime() ?? 0) - (parseUtc(b.kickoff_utc)?.getTime() ?? 0));
  }, [allGames, selectedDay]);

  // Uma linha por OPORTUNIDADE, não por jogo. Colapsar por jogo escondia a
  // segunda linha do mesmo confronto — num dia com duas oportunidades no
  // Bournemouth × Everton, a lista mostrava uma e sumia com a outra. A grade de
  // jogos ao lado continua com uma linha por partida, que é o papel dela.
  const realOpps = useMemo(
    () => [...comNumeros].sort((a, b) => compararOportunidades(a, b)),
    [comNumeros],
  );
  const oppsByFixture = isDemo ? demoBoard : realOpps;
  // O destaque é a primeira em faixa Alta ou Média, e não necessariamente a de
  // maior Score: faixa não é função pura do Score, porque as portas de odd por
  // mercado podem deixar a linha mais bem pontuada fora do destaque. Testar só a
  // posição zero fazia o bloco sumir num dia que tinha destaque.
  const heroOpp = oppsByFixture.find((o) => ehDestaque(o.faixa)) ?? null;
  // A favor e Contra do destaque, do MESMO contrato que a tela de detalhe usa.
  // O backend decide o grupo de cada motivo; aqui só se traduz o slug pelo
  // catálogo e se corta a lista no que cabe no card.
  // O isLoading importa: sem ele o card não distingue "ainda carregando" de
  // "carregou e não tem motivo", e mostra o texto do "Por quê" antes de trocar
  // por A favor / Contra na cara do usuário.
  const { data: contratoMotivos, isLoading: carregandoMotivos } =
    useFutebolFixtureReasonContract(heroOpp?.fixture_id);
  const { favor: heroFavor, contra: heroContra } = useMemo(() => {
    const vazio = { favor: [] as Motivo[], contra: [] as Motivo[] };
    if (!heroOpp) return vazio;
    const lado = ladoDaSaida(heroOpp.market, heroOpp.outcome);

    // A MESMA função que o resumo do jogo e o painel da lista usam (#334). Antes
    // esta tela casava a linha do contrato por conta própria, com `===` estrito
    // — e a linha vem em float, então ela podia não casar e cair no texto de
    // fallback em vez dos motivos. Também não ordenava por peso nem excluía
    // premissa de peso zero, então as três telas diziam coisas diferentes sobre
    // a mesma oportunidade.
    const explicacao = explicacaoDaLeitura(
      {
        mercado: heroOpp.market,
        candidato: heroOpp,
        // O destaque da home é sempre uma oportunidade publicada, logo tem preço.
        temPreco: true,
        contrato: contratoMotivos,
        numeros: undefined,
        historico: undefined,
        lado,
      },
      // Três e duas: o card tem altura fixa e a leitura tem que caber de relance.
      { max: 3, incluirPesoZero: false, maxContra: 2 },
    );

    // A frase vem do catálogo de idioma, pedida por mercado+slug+mando — o
    // `slug` continua sendo a identidade do motivo para a tela (#544).
    const traduzir = (itens: typeof explicacao.itens, negativo: boolean) =>
      itens.map(({ premissa }) => ({
        slug: premissa.slug,
        texto: copy.premissa(heroOpp.market, premissa, lado, negativo),
      }));

    return {
      favor: traduzir(explicacao.itens, false),
      contra: traduzir(explicacao.contra, true),
    };
  }, [heroOpp, contratoMotivos, copy]);
  // A escala da janela, e não a da linha: a registrada não declara versão.
  const textoScore = copy.textoDoScore(escalaDeExibicao(dayRows));
  // A população que a home exibe E que a tela de Oportunidades lista por
  // padrão: faixa Alta ou Média, com número. É ela que manda na conta do
  // convite — nunca o total do dia.
  const emDestaque = oppsByFixture.filter((o) => ehDestaque(o.faixa));
  const moreOpps = emDestaque.filter((o) => o !== heroOpp).slice(0, 4);
  const nOpps = isDemo ? demoBoard.length : dayRows.length;
  // A grade mostra menos do que existe?
  //
  // Só isto — e não QUANTAS faltam. A versão anterior anunciava um "restantes"
  // calculado por subtração, e ele nunca batia com o número do título: eram
  // duas frases, lado a lado, com números diferentes sobre a mesma lista.
  // Título e convite agora dizem o MESMO número, o tamanho da lista que o
  // destino abre, e a subtração deixou de ter para que existir.
  //
  // O que sobrou é a guarda: não convidar para uma lista que já está inteira
  // na tela. O destaque conta, porque ele também é uma das `emDestaque`.
  const haMaisQueAGrade = emDestaque.length > moreOpps.length + (heroOpp ? 1 : 0);
  // O placar do coletor entra AQUI, no recorte do dia — e não na lista inteira
  // (issue #479). `allGames` é a temporada de treze ligas: perguntar por ela
  // arrastaria todo jogo adiado desde janeiro, e foi para tapar esse buraco que
  // a primeira versão inventou uma janela de sete dias — que, de quebra, parava
  // de perguntar pelo jogo antigo preso, justamente o que o coletor sabe
  // responder desde que as ligas foram ligadas (#478).
  const dayGamesFrescos = useJogosComPlacarFresco(isDemo ? [] : dayGames, agora);
  // A MESMA agenda de exemplo da tela de jogos, e no dia selecionado. A lista
  // fixa que estava aqui tinha os jogos cravados em agosto de 2025, então o
  // trilho do tour mostrava uma data e a régua acima dele outra.
  const gameList = isDemo ? makeDemoAgenda(selectedDay) : dayGamesFrescos;
  // O que CABE na coluna, que não é o mesmo que o total do dia — o cabeçalho
  // continua dizendo "33 partidas" porque essa é a verdade sobre o dia; o que
  // muda é quantas linhas a coluna empilha. Recalcula com o relógio, então o
  // jogo que apita sai sozinho e outro entra no lugar, sem recarregar a página.
  const gradeDeJogos = useMemo(
    () => selecionarJogosDaGrade(gameList, agora),
    [gameList, agora],
  );
  // As duas contagens da régua, lado a lado nos KPIs. Saem da MESMA lista e da
  // mesma função, para não existir a chance de uma contar sobre um recorte e a
  // outra sobre outro — que foi o defeito que juntou `emDestaque` num lugar só.
  const alta = oppsByFixture.filter((o) => faixaTone(o.faixa) === 'alta').length;
  const media = oppsByFixture.filter((o) => faixaTone(o.faixa) === 'media').length;

  // contagem de jogos por dia (BRT) — pros chips do stepper
  const gamesByDay = useMemo(() => {
    const m: Record<string, number> = {};
    allGames.forEach((f) => { const d = parseUtc(f.kickoff_utc || f.date_utc); if (d) { const k = brtDateStr(d); m[k] = (m[k] ?? 0) + 1; } });
    return m;
  }, [allGames]);

  const futebolSteps = useMemo(
    // A barra segue a agenda (`lFix`), não o carregamento da tela inteira —
    // ver o comentário dela lá embaixo. O tour precisa da mesma condição, senão
    // ele aponta para um alvo que não está lá.
    () => makeFutebolSteps({ hasDayBar: !lFix && days.length > 0 }),
    [lFix, days.length],
  );

  return (
    <div className="theme-bolao min-h-screen bg-canvas flex flex-col">
      <Seo route="/futebol" />
      {/* backTo fixo no hub: /futebol é uma home de produto, então "voltar"
          significa trocar de produto, não desfazer o último passo. */}
      <AnalyticsNav variant="rebrand" showBack backTo="/inicio" />
      <OnboardingTour tourId={FUTEBOL_TOUR_ID} steps={futebolSteps} run={futebolTour.run} onFinish={futebolTour.finish} />
      {/* A barra de datas era o MAIOR empurrão da tela: medimos 0,080 de CLS
          nela sozinha. Ela nascia só depois das consultas, no alto de tudo, e
          descia a página inteira de uma vez — por cima de quem já estava
          lendo. É assim que se ganha um clique errado.

          Agora a faixa existe desde a primeira pintura com a altura final
          reservada: a altura das pílulas (ALTURA_DA_PILULA, do próprio stepper)
          mais o respiro de 12px em cima e
          embaixo (py-3). O conteúdo real entra dentro dela sem mover nada.

          A espera é `lFix`, e não o `loading` da tela inteira, porque tudo o
          que a barra mostra — os dias, o dia escolhido, a contagem por dia —
          sai de `allGames` e de mais nada. Esperar o board e o histórico
          deixaria a régua travada por causa de consultas que ela não usa.

          ⚠️ Num dia sem jogo NENHUM nas ligas do painel, `days` fica vazio e a
          faixa reservada some quando a agenda chega — um empurrão de 61px para
          CIMA. É troca consciente: o empurrão de antes era garantido, em toda
          visita; este só acontece num dia em que a tela também não tem mais
          nada para mostrar. */}
      {(lFix || days.length > 0) && (
        <div data-tour="futebol-datas" className="bg-white border-b border-line">
          <div className="max-w-[1480px] w-full mx-auto px-4 md:px-6 py-3">
            {lFix ? (
              <Skeleton className={`${ALTURA_DA_PILULA} w-full max-w-[420px] rounded-full bg-canvas-2`} />
            ) : (
              <FutebolDayStepper days={days} value={selectedDay} onChange={setDay} counts={gamesByDay} />
            )}
          </div>
        </div>
      )}
      <div className="max-w-[1480px] w-full mx-auto px-4 md:px-6 py-6 md:py-7 flex flex-col gap-6 md:gap-7 flex-1">
        <DemoRibbon show={isDemo} />

        {/* Briefing */}
        <div className="grid md:grid-cols-12 gap-5">
          <div className="md:col-span-5">
            {/* O <h1> é o nome da página ("Futebol hoje"), e não a data (#639):
                é o que a busca lê como título principal. Ele mora no sobretítulo,
                com a mesma letra pequena de antes, e a data segue grande logo
                abaixo como texto secundário. O desenho da tela não muda. */}
            <div className={`${LABEL} flex items-center gap-2`}><h1>{t('hoje.titulo')}</h1>{isDemo && <DemoBadge />}</div>
            <p data-tour="futebol-hero" className="font-display text-3xl md:text-[40px] font-extrabold tracking-tight leading-none text-ink mt-1">{fmtTodayHeader(selectedDate)}</p>
            {/* Duas linhas reservadas no celular. A frase começa em "Sem jogos
                nesse dia" (uma linha) e vira "6 jogos · 4 oportunidades · 2 de
                faixa Alta" (duas), e a diferença descia o raio-x e tudo o que
                vem abaixo dele — dois empurrões de 0,023 por carregamento, um
                para cada passada dos dados. No desktop a coluna é larga e a
                frase nunca quebra, então lá não há altura a reservar. */}
            <p className="text-sm mt-2.5 text-ink-2 min-h-10 md:min-h-0">
              {gameList.length > 0 ? (
                <>
                  <span className="font-semibold text-ink">{t('contagem.jogos', { count: gameList.length })}</span>
                  {nOpps > 0 && <> · {t('contagem.oportunidades', { count: nOpps })}</>}
                  {/* Quantas são Alta é leitura do modelo, igual ao indicador ao
                      lado: sem acesso não sai. Quantas existem é contagem, e essa
                      fica. */}
                  {!locked && alta > 0 && <> · <span className="font-semibold text-forest">{t('hoje.resumo.deFaixaAlta', { count: alta })}</span></>}
                </>
              ) : t('hoje.resumo.semJogos')}
            </p>
            <div className="flex items-center gap-2 mt-3 text-[11px] tabular-nums text-ink-3">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-forest" />
              <span>{t('hoje.resumo.oddsRevisadas')}</span>
            </div>
          </div>
          <div data-tour="futebol-resumo" className="md:col-span-7 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label={t('hoje.kpi.jogos')} value={loading ? '—' : gameList.length} sub={isToday ? t('hoje.kpi.jogosSubHoje') : t('hoje.kpi.jogosSubDia')} />
            <Kpi label={t('hoje.kpi.oportunidades')} value={loading ? '—' : nOpps} sub={t('hoje.kpi.oportunidadesSub')} tone="green" />
            {/* Quantas existem é contagem, e a contagem sobrevive ao bloqueio.
                Quantas são Alta e qual a melhor diferença do dia já são leitura
                do modelo: sem acesso elas chegam nulas, e imprimir "0" e "—"
                afirmaria sobre o dia algo que a tela não sabe. */}
            <Kpi label={t('hoje.kpi.faixaAlta')} value={loading ? '—' : locked ? <ValorBloqueado /> : alta} sub={t('hoje.kpi.faixaAltaSub')} anchor />
            {/* Este cartão era a maior diferença do dia para o preço justo, e
                antes disso "Melhor valor" — o rótulo alternava conforme o sinal,
                porque num dia de diferença negativa (o normal desde 03/09) o
                verde dizia boa notícia com número de má notícia.

                Com o valor fora da tela (#519) ele perdeu o objeto: o número
                não existe mais em lugar nenhum do produto, e um KPI sozinho não
                pode ser o único a mostrá-lo. No lugar entra a contagem da faixa
                Média, que é a companheira natural da faixa Alta ao lado — as
                duas leem a mesma régua e respondem a mesma pergunta: quanto do
                dia sustenta a leitura. */}
            <Kpi
              label={t('hoje.kpi.faixaMedia')}
              value={loading ? '—' : locked ? <ValorBloqueado /> : media}
              sub={t('hoje.kpi.faixaMediaSub')}
              tone="amber"
            />
          </div>
        </div>

        {/* Ela nascia depois de TODAS as consultas e jogava o raio-x, o
            destaque e os cartões para baixo, em cima de quem já estava lendo.
            Quem decide o espaço dela agora é o gancho, na primeira pintura: a
            regra, o número medido e o porquê estão em use-faixa-de-acesso.ts. */}
        <FutebolAccessBanner access={acessoDaFaixa} />

        {/* Hero / sem valor */}
        {loading ? (
          <Skeleton className="h-64 w-full bg-canvas-2 rounded-2xl" />
        ) : locked && nOpps > 0 ? (
          // Sem acesso o board chega com as colunas nulas, então `heroOpp` é
          // sempre nulo e a tela cairia em "Sem valor claro hoje" — que é
          // mentira: há oportunidade, ela é de assinante. As duas frases são
          // diferentes de propósito.
          <div className={`${CARD} p-6 flex items-start gap-3`}>
            <Lock className="w-5 h-5 text-forest mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-ink">
                {t('hoje.bloqueio.titulo', {
                  count: nOpps,
                  quando: isToday ? t('hoje.quando.hoje') : t('hoje.quando.nesseDia'),
                })}
              </p>
              <p className="text-xs text-ink-2 mt-1">{t('hoje.bloqueio.descricao')}</p>
            </div>
          </div>
        ) : heroOpp ? (
          <TopValueHero
            o={heroOpp}
            favor={heroFavor}
            contra={heroContra}
            carregandoMotivos={carregandoMotivos}
            textoScore={textoScore}
            to={hrefDaSaida(heroOpp.fixture_id, heroOpp)}
            aoClicar={() =>
              jogoClicado({
                game_id: heroOpp.fixture_id,
                source: 'home_featured',
                position: 0,
                is_featured: true,
                destination_path: hrefDaSaida(heroOpp.fixture_id, heroOpp),
                competition: heroOpp.competition,
                opportunity_id: idDaOportunidade(heroOpp),
              })
            }
          />
        ) : (
          <div className={`${CARD} p-6 flex items-start gap-3`}>
            <Zap className="w-5 h-5 text-ink-3 mt-0.5 shrink-0" />
            <div>
              {/* A ausência é explicada pela RÉGUA, não pelo preço. Dizia "Sem
                  valor claro" e culpava a odd: "as melhores estão perto da linha
                  justa do mercado". Só que quem esvazia esta tela é o Score — é
                  ele que decide o destaque —, e desde o #519 o preço nem
                  aparece, então explicar por ele seria explicar pelo invisível. */}
              <p className="text-sm font-semibold text-ink">
                {t('hoje.semDestaque.titulo', {
                  quando: isToday ? t('hoje.quando.hoje') : t('hoje.quando.nesseDia'),
                })}
              </p>
              <p className="text-xs text-ink-2 mt-1">
                {days.length > 1 ? t('hoje.semDestaque.descricaoComSetas') : t('hoje.semDestaque.descricao')}
              </p>
            </div>
          </div>
        )}

        {/* 2-col: mais oportunidades + jogos de hoje.
            `min-w-0` nos filhos: item de grid tem `min-width:auto` e se recusa a
            encolher abaixo do próprio conteúdo — abaixo de 375px isso empurrava
            a página inteira e criava rolagem lateral. */}
        <div className="grid md:grid-cols-12 gap-6">
          <div data-tour="futebol-oportunidades" className="md:col-span-8 min-w-0">
            <div className="flex items-end justify-between mb-3">
              {/* `min-w-0`: item de flex não encolhe abaixo do próprio
                  conteúdo sem isto, e o título aqui dentro é `truncate`. Os
                  dois só funcionam juntos — sem este, uma fonte de navegador
                  ampliada empurraria a linha para fora e traria de volta a
                  rolagem lateral que o comentário do grid acima registra como
                  bug antigo. */}
              <div className="min-w-0">
                {/* A hierarquia estava invertida: o negrito era "Por
                    confiabilidade" — o CRITÉRIO DE ORDENAÇÃO — e o número, que
                    é o que faz alguém querer ver o resto, não aparecia em lugar
                    nenhum. Ninguém clica em critério de ordenação. O critério
                    desceu pro sobretítulo, que é o lugar dele, e o negrito
                    passou a contar quantas o dia tem.

                    Sem acesso, `nOpps` continua contando (o board devolve as
                    linhas com as colunas nulas), então o número segue honesto
                    no bloqueio — é ele que mostra que há produto ali dentro. */}
                {/* ⚠️ CELULAR PRIMEIRO: é de onde vem a maior parte dos leads,
                    e foi lá que a primeira versão quebrou. O sobretítulo tem
                    caixa alta com `tracking` de 0.16em — ele ocupa MUITO mais
                    largura do que o número de letras sugere, e "Ordenadas por
                    confiabilidade" virava duas linhas sozinho. "Por
                    confiabilidade" diz a mesma coisa e cabe em uma. */}
                <div className={LABEL}>{t('hoje.lista.sobretitulo')}</div>
                {/* `truncate` é o que garante a linha única prometida — e não
                    um `whitespace-nowrap` solto, que segura a linha mas deixa o
                    texto transbordar em vez de cortar.

                    O que costumava estourar era o sufixo do dia: com ele, o
                    título ficava largo demais pro celular. Ele agora só aparece
                    a partir de `sm`, onde há largura sobrando — no celular o
                    seletor de dia fica logo acima, então "hoje" ali era
                    repetição que custava uma linha. */}
                {/* ⚠️ `nOpps` AQUI É DELIBERADO: é o mesmo número do KPI
                    "Oportunidades" no topo desta tela. As duas superfícies
                    falam da mesma coisa — pelo glossário, Oportunidade é a
                    candidata aprovada para publicação — e divergir delas é
                    fazer a página se contradizer sozinha.

                    ⚠️ E É POR ISSO QUE O CONVITE AO LADO NÃO LEVA NÚMERO.
                    A lista do destino nasce filtrada por faixa Alta ou Média
                    (`FAIXAS_FILTRO_PADRAO`, em `useState`, sem ler a URL), e
                    por isso mostra MENOS que `nOpps`. Um botão dizendo "Ver
                    todas as 331" abriria uma tela com 154 — a promessa
                    quebrada que o review já pegou uma vez aqui.

                    Quem quiser pôr número no botão precisa antes fazer o link
                    carregar o filtro, senão o defeito volta. */}
                <div className="text-lg font-bold tracking-tight text-ink mt-0.5 truncate">
                  {loading || nOpps === 0 ? (
                    t('hoje.lista.tituloPadrao')
                  ) : (
                    <>
                      {t('contagem.oportunidades', { count: nOpps })}
                      <span className="hidden sm:inline"> {isToday ? t('hoje.quando.hoje') : t('hoje.quando.nesseDia')}</span>
                    </>
                  )}
                </div>
              </div>
              {/* O convite ganhou corpo: fundo, contorno e altura, nos mesmos
                  tokens `forest` que a tela já usa — nenhuma cor nova entrou.

                  O motivo de clicar não está mais na copy do botão, e sim no
                  número grande ao lado: a grade mostra quatro cartões sob um
                  título que anuncia centenas. O peso do botão é o que resolve a
                  discrição original — ele era texto de 12px e passava batido.

                  Sem acesso o convite continua igual, e é de propósito: a lista
                  do destino mostra os mesmos cadeados que esta home mostra, e a
                  faixa do topo é quem vende. Esconder o caminho apagaria de
                  quem ainda não assina que existe produto ali dentro — que é o
                  contrário do que o bloqueio desta tela faz. */}
              <Link
                to={comDia('/futebol/oportunidades', selectedDay)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-rebrand-md border border-forest/30 bg-forest/[0.08] text-forest hover:bg-forest hover:text-canvas hover:border-forest transition text-[12px] font-bold px-3 h-11"
              >
                {/* Copy curta também serve ao celular: o botão fica AO LADO do
                    título, e cada caractere aqui é largura roubada de lá. Era
                    isso, mais que o tamanho da fonte, que quebrava o título em
                    duas linhas na primeira versão. */}
                {t('hoje.lista.verTodas')}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {loading ? (
              <div className="grid sm:grid-cols-2 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 w-full bg-canvas-2 rounded-rebrand-md" />)}</div>
            ) : locked && nOpps > 0 ? (
              // Um cadeado por oportunidade contada. Some-los apagaria da home
              // que existe produto aqui dentro; mostrá-los inteiros é o
              // vazamento que este trabalho fecha.
              <div className="grid sm:grid-cols-2 gap-4">
                {Array.from({ length: Math.min(nOpps, 4) }).map((_, i) => <CartaoBloqueado key={i} />)}
              </div>
            ) : moreOpps.length > 0 ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {moreOpps.map((o, i) => (
                  <OppCard
                    key={`${o.fixture_id}-${o.market}-${o.outcome}-${o.line_value}`}
                    o={o}
                    to={hrefDaSaida(o.fixture_id, o)}
                    aoAparecer={() =>
                      oportunidadeExibida(
                        propsDaOportunidade(o, {
                          source: 'home_games',
                          subscription_status: access?.state ?? 'unknown',
                          position: i,
                        }),
                      )
                    }
                    aoClicar={() =>
                      jogoClicado({
                        game_id: o.fixture_id,
                        source: 'home_games',
                        position: i,
                        is_featured: false,
                        destination_path: hrefDaSaida(o.fixture_id, o),
                        competition: o.competition,
                        opportunity_id: idDaOportunidade(o),
                      })
                    }
                  />
                ))}
              </div>
            ) : (
              <div className={`${CARD} p-6 text-center text-sm text-ink-3`}>{t('hoje.lista.vazio')}</div>
            )}

            {/* Segunda chamada, no fim da grade.
                Quem rolou os quatro cartões inteiros é quem tem MAIS intenção
                na tela — e, até aqui, não encontrava nada ali: a única saída
                pra lista ficava lá em cima, já fora do campo de visão.

                Só aparece quando a grade mostra menos do que existe. Convidar
                para uma lista que já está inteira na tela é insistir sem ter o
                que oferecer — e o `moreOpps.length > 0` que havia aqui era
                contraditório: escondia a chamada justamente quando a grade caía
                no estado vazio, que é quando o caminho para a lista importa
                mais. */}
            {!loading && haMaisQueAGrade && (
              <Link
                to={comDia('/futebol/oportunidades', selectedDay)}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-rebrand-md border border-dashed border-forest/40 bg-forest/[0.04] text-forest hover:bg-forest/[0.09] transition text-[13px] font-bold h-11"
              >
                {isToday ? t('hoje.lista.verTodasHoje') : t('hoje.lista.verTodasDoDia')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>

          <div data-tour="futebol-jogos" className="md:col-span-4 min-w-0">
            <div className="flex items-end justify-between mb-3">
              <div>
                <div className={LABEL}>{isToday ? t('hoje.grade.sobretituloHoje') : t('hoje.grade.sobretituloDia')}</div>
                <div className="text-lg font-bold tracking-tight text-ink mt-0.5">{t('contagem.partidas', { count: gameList.length })}</div>
              </div>
              <Link to={comDia('/futebol/jogos', selectedDay)} className="text-[12px] font-semibold inline-flex items-center gap-1 text-forest hover:text-forest-2">
                {t('hoje.grade.verTodos')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {loading ? (
              <Skeleton className="h-64 w-full bg-canvas-2 rounded-rebrand-md" />
            ) : gradeDeJogos.length > 0 ? (
              <div className={`${CARD} overflow-hidden`}>
                {gradeDeJogos.map((f, i) => (
                  <GameRailRow
                    key={f.fixture_id}
                    f={f}
                    best={bestByFixture.get(f.fixture_id) ?? null}
                    to={hrefDaSaida(f.fixture_id, bestByFixture.get(f.fixture_id))}
                    locked={locked}
                    aoClicar={() => {
                      const melhor = bestByFixture.get(f.fixture_id);
                      jogoClicado({
                        game_id: f.fixture_id,
                        source: 'home_games',
                        position: i,
                        is_featured: false,
                        destination_path: hrefDaSaida(f.fixture_id, melhor),
                        competition: f.competition ?? null,
                        opportunity_id: melhor ? idDaOportunidade(melhor) : null,
                      });
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className={`${CARD} p-6 text-center text-sm text-ink-3`}>{t('hoje.grade.vazio')}</div>
            )}
          </div>
        </div>

        {/* Banner honesto */}
        <div data-tour="futebol-metodologia" className="rounded-rebrand-md px-5 py-4 flex items-start gap-3" style={{ background: '#fef7df', border: '1px solid #fde68a' }}>
          <span className="mt-0.5 shrink-0" style={{ color: '#9a6c00' }}><AlertTriangle className="w-4 h-4" /></span>
          <div className="text-[12px] leading-relaxed" style={{ color: '#5a3c00' }}>
            <span className="font-semibold">{t('aviso.naoERecomendacao')}</span> {t('hoje.aviso')}
          </div>
        </div>
      </div>
    </div>
  );
}
