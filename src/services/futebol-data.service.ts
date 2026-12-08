import { supabase } from '@/integrations/supabase/client';
import type { LinhaPublicada } from '@/components/placar/placar-agregacao';
import {
  normalizeFutebolScoreRows,
  type FutebolScoreVersion,
} from './futebol-score-contract';
import {
  filtrarMercadosOcultos,
  type MercadoOculto,
  ocultosAgora,
  VITRINE_FALLBACK,
} from '@/utils/futebol-mercados-ocultos';
import {
  CORTE_FALLBACK,
  filtrarCorteDeValor,
  separaNoCorteDeValor,
  type LimiarDeValor,
} from '@/utils/futebol-corte-de-valor';
import type { Saida } from '@/utils/futebol-saida';

// A vitrine muda por UPDATE no banco, não por release, então a lista não pode
// ser lida uma vez e congelada pela vida da aba. Cinco minutos é curto o
// bastante para devolver um mercado sem pedir refresh, e longo o bastante para
// não somar uma chamada a cada carga do board.
const MERCADOS_OCULTOS_TTL_MS = 5 * 60 * 1000;
let mercadosOcultosCache: { valor: MercadoOculto[]; expiraEm: number } | null = null;
// O corte de valor muda pelo mesmo caminho (UPDATE, migration 144), então vale o
// mesmo prazo.
let limiaresCache: { valor: LimiarDeValor[]; expiraEm: number } | null = null;

// As RPCs de futebol ainda não estão nos tipos gerados do Supabase (existem
// só no dev, lendo BigQuery via FDW no schema bq_futebol). Cast pra any, mesmo
// padrão de nba-data.service.ts.
const supabaseClient = supabase as any;

// Retry com backoff, pulando erros determinísticos (função/coluna inexistente).
async function withRetry<T>(fn: () => Promise<T>, retries = 2, delay = 1200): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const err = error as any;
      const code = String(err?.code || '');
      const message = String(err?.message || '');
      const nonRetryable =
        new Set(['42883', 'PGRST202', 'PGRST204']).has(code) ||
        (message.includes('function') && message.includes('does not exist'));
      if (nonRetryable) throw err;
      lastError = error as Error;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, delay));
        delay *= 1.5;
      }
    }
  }
  throw lastError;
}

// Slug da competição. String livre (data-driven) — o backend é a fonte de verdade
// (futebol.fact_fixtures.competition). Rótulos/ordem ficam em utils/futebol-competitions.
export type Competition = string;

export interface FutebolFixture {
  fixture_id: number;
  round: string | null;
  kickoff_utc: string | null;
  date_utc: string | null;
  status_short: string | null;
  status_long: string | null;
  home_team_id: number;
  home_team_name: string;
  home_team_logo: string | null;
  away_team_id: number;
  away_team_name: string;
  away_team_logo: string | null;
  goals_home: number | null;
  goals_away: number | null;
}

/**
 * Linha da agenda por dia (RPC get_futebol_fixtures_by_day, migration 092).
 * Traz `competition` e `season` que o get_futebol_fixtures não devolve: numa lista
 * de uma liga só o front já sabia qual era, numa lista multi-liga não, e o link do
 * time é /futebol/time/:id?c=&s=. O `day_brt` vem calculado no banco pelo
 * public.futebol_dia_brt, então o front não precisa reimplementar a virada de dia.
 */
export interface FutebolFixtureByDay extends FutebolFixture {
  competition: string;
  season: number;
  day_brt: string;
}

/**
 * Um candidato (mercado + saída + linha) com as premissas acesas e apagadas.
 * RPC get_futebol_fixture_premissas, migration 093.
 *
 * Dois estados só: as tabelas int_* não têm NULL, então premissa sem dado hoje é
 * indistinguível de premissa apagada. É o T3 da recalibragem; quando ele entrar,
 * entra um terceiro array aqui.
 */
export interface FutebolFixturePremissas {
  market: string;
  outcome: string;
  line_value: number | null;
  pts_premissas: number;
  penalidades_pts: number;
  acesas: string[];
  apagadas: string[];
  penalidades: string[];
}

/** Um motivo do contrato de leitura: o banco define o grupo e o front apenas o exibe. */
export interface FutebolFixtureReasonItem {
  id: string;
  tipo: 'premissa' | 'componente_score' | 'penalidade';
  texto?: string;
  pontos?: number;
}

/**
 * Desde quando cada saída está publicada, por oportunidade
 * (RPC get_futebol_fixture_disponivel_desde, issue #300).
 *
 * É o início da disponibilidade CONTÍNUA ATUAL: uma rejeição seguida de
 * reativação reinicia o relógio. Vem `null` quando a chave já existia antes de
 * o snapshot estrear, porque ali o horário dataria a estreia e não a
 * publicação — melhor vazio que inventado.
 */
export interface FutebolFixtureDisponibilidade {
  market: string;
  outcome: string;
  line_value: number | null;
  disponivel_desde: string | null;
}

/**
 * Motivos de qualquer saída cotada da Bancada (RPC get_futebol_fixture_reason_contract).
 * A separação favor/contra é autoridade do backend; não derive o lado pelo slug.
 *
 * `componentes_score` saiu no contrato de contexto (spec #301): o Score deixou
 * de ser uma soma de partes exibível, então a RPC não devolve mais a
 * decomposição. Campo extra numa resposta antiga é inofensivo em runtime, então
 * o tipo pode andar na frente da virada.
 */
export interface FutebolFixtureReasonContractRow {
  market: string;
  outcome: string;
  line_value: number | null;
  score: number;
  favor: FutebolFixtureReasonItem[];
  contra: FutebolFixtureReasonItem[];
}

/**
 * Números de temporada de um lado do confronto (RPC get_futebol_fixture_numeros).
 * Serve para EMBASAR as premissas: sem o número, "em boa fase" é adjetivo.
 * `ate` é o snapshot_date, para a tela declarar a data do dado.
 */
export interface FutebolFixtureNumeros {
  side: 'home' | 'away';
  team_id: number;
  team_name: string;
  posicao: number | null;
  pontos: number | null;
  zona: string | null;
  jogos: number | null;
  jogos_casa: number | null;
  jogos_fora: number | null;
  v_casa: number | null;
  e_casa: number | null;
  d_casa: number | null;
  v_fora: number | null;
  e_fora: number | null;
  d_fora: number | null;
  gf_casa: number | null;
  ga_casa: number | null;
  gf_fora: number | null;
  ga_fora: number | null;
  gf_total: number | null;
  ga_total: number | null;
  clean_sheets: number | null;
  sem_marcar: number | null;
  forma: string | null;
  h2h_jogos: number | null;
  h2h_vitorias: number | null;
  h2h_empates: number | null;
  ate: string | null;
}

/**
 * O VALOR que uma premissa comparou, publicado pelo mart (RPC 158, issue #464).
 *
 * Uma linha por saída × mercado × premissa × insumo. `premissa` e `insumo` vêm
 * sem tradução: o vocabulário é do dbt, e copiá-lo para cá criaria mais uma
 * cópia para divergir sozinha. Hoje só o 1X2 é populado, e linha gravada antes
 * do deploy não tem valor — ausência é normal, não erro.
 */
export interface FutebolFixtureInsumo {
  outcome: string;
  market: string;
  line_value: number | null;
  premissa: string;
  insumo: string;
  valor: number | null;
}

/**
 * Um jogo passado de um dos times, em QUALQUER competição, antes do apito (RPC 117).
 *
 * É o que permite auditar o insumo: recortado pela janela e pelo mando de cada
 * premissa, o que sai destas linhas reproduz o número que acendeu a premissa —
 * medido contra o mart de produção em 120 pares.
 *
 * ⚠️ O texto anterior dizia "na competição e temporada do confronto", e era o
 * recorte que a 095 fazia. A 117 o removeu porque ele nunca foi o do modelo: ele
 * casava o gráfico com o perfil de temporada, que não é insumo de premissa
 * nenhuma (#350).
 */
export interface FutebolFixtureHistorico {
  side: 'home' | 'away';
  team_id: number;
  team_name: string;
  past_fixture_id: number;
  data: string;
  ordem: number;
  /**
   * O jogo é da mesma competição e temporada do confronto analisado?
   *
   * A consulta devolve jogos de QUALQUER competição (#350); este booleano é o que
   * permite a cada premissa recortar de novo, para as que ainda medem uma
   * competição só. Vem como booleano, e não como o nome da competição, porque
   * quem compara é a própria consulta — a tela teria de carregar o dado do
   * confronto por três componentes só para refazer a mesma comparação.
   */
  mesma_competicao: boolean | null;
  em_casa: boolean;
  adversario: string;
  /** Para o escudo do adversário embaixo da barra. */
  adversario_id: number;
  gols_pro: number;
  gols_contra: number;
  total_gols: number;
  ambos_marcaram: boolean;
  sem_sofrer: boolean;
  sem_marcar: boolean;
  /** Gols esperados do time no jogo. Null onde a API não entregou (9% dos jogos). */
  xg: number | null;
  xg_contra: number | null;
  resultado: 'V' | 'E' | 'D';
}

/** Um dia com jogo, pra régua de datas (RPC get_futebol_fixture_days). */
export interface FutebolFixtureDay {
  day_brt: string;
  jogos: number;
  ligas: number;
}

/** Competição + temporada que existe de fato no mart (RPC get_futebol_competitions). */
export interface FutebolCompetitionInfo {
  competition: string;
  season: number;
  jogos: number;
  primeiro: string | null;
  ultimo: string | null;
}

export interface FutebolTeamStats {
  team_side: 'home' | 'away';
  team_id: number | null;
  team_name: string | null;
  shots_on_goal: number | null;
  shots_off_goal: number | null;
  total_shots: number | null;
  blocked_shots: number | null;
  shots_insidebox: number | null;
  shots_outsidebox: number | null;
  fouls: number | null;
  corner_kicks: number | null;
  offsides: number | null;
  ball_possession: number | null;
  yellow_cards: number | null;
  red_cards: number | null;
  goalkeeper_saves: number | null;
  total_passes: number | null;
  passes_accurate: number | null;
  passes_pct: number | null;
  expected_goals: number | null;
  goals_prevented: number | null;
}

export interface FutebolFormResult {
  fixture_id: number;
  date_utc: string;
  opponent: string;
  side: 'home' | 'away';
  goals_for: number;
  goals_against: number;
  result: 'W' | 'D' | 'L';
}

export interface FutebolH2H {
  fixture_id: number;
  date_utc: string;
  season: number;
  home_team_name: string;
  away_team_name: string;
  goals_home: number | null;
  goals_away: number | null;
}

export interface FutebolPlayerStat {
  player_id: number;
  team_side: 'home' | 'away';
  player_name: string | null;
  minutes: number | null;
  rating: number | null;
  goals: number | null;
  assists: number | null;
  shots_total: number | null;
  shots_on: number | null;
  passes_key: number | null;
  tackles_total: number | null;
  is_substitute: boolean | null;
}

export interface FutebolLineup {
  team_id: number;
  team_name: string | null;
  team_side: 'home' | 'away';
  formation: string | null;
  coach_name: string | null;
  /**
   * 'confirmed' = escalação anunciada antes do apito · 'real' = registro de
   * quem entrou em campo, montado depois do jogo. A RPC devolve UMA fase por
   * jogo, nunca as duas. Ver `futebol-escalacao.ts`.
   */
  lineup_phase: string | null;
}

export interface FutebolEvent {
  minute: number | null;
  minute_extra: number | null;
  team_side: 'home' | 'away';
  team_name: string | null;
  player_name: string | null;
  assist_player_name: string | null;
  event_type: 'Goal' | 'Card' | 'subst' | 'Var' | string;
  event_detail: string | null;
}

export interface FutebolLineupPlayer {
  team_id: number;
  team_side: 'home' | 'away';
  is_starter: boolean | null;
  player_slot: number | null;
  player_id: number | null;
  player_name: string | null;
  shirt_number: number | null;
  position: string | null;
  grid: string | null;
  /** Mesma fase de `FutebolLineup`. Ver `futebol-escalacao.ts`. */
  lineup_phase: string | null;
}

export interface FutebolFixtureDetail {
  fixture: (FutebolFixture & {
    competition: Competition;
    season: number;
    status_elapsed: number | null;
    venue_name: string | null;
    venue_city: string | null;
    score_halftime_home: number | null;
    score_halftime_away: number | null;
  }) | null;
  stats: FutebolTeamStats[];
}

export interface FutebolFixtureExtras {
  events: FutebolEvent[];
  player_stats: FutebolPlayerStat[];
  form_home: FutebolFormResult[];
  form_away: FutebolFormResult[];
  lineups: FutebolLineup[];
  lineup_players: FutebolLineupPlayer[];
}

export interface FutebolInjury {
  team_id: number;
  player_id: number;
  player_name: string;
  injury_type: string;
  injury_reason: string;
}

export interface FutebolH2HMeeting {
  fixture_id: number;
  date_utc: string;
  competition: string;
  season: number;
  home_team_name: string;
  away_team_name: string;
  goals_home: number | null;
  goals_away: number | null;
  winner_team_id: number | null;
}

export interface FutebolStandingRow {
  team_id: number;
  team_name: string;
  rank: number;
  points: number;
  played: number;
  wins: number;
  draws: number;
  loses: number;
  goals_for: number;
  goals_against: number;
  goals_diff: number;
  rank_description: string | null;
  /** Grupo da fase de grupos ('Group A'…). Em pontos corridos vem o nome da liga,
   *  que é como a API marca quem não tem grupo. Ver migration 096. */
  group_name: string | null;
}

export type FutebolZone = 'libertadores' | 'sula' | 'rebaixamento' | null;

/** Classifica a zona da tabela a partir do rank_description oficial. */
export function futebolZone(desc: string | null | undefined): FutebolZone {
  if (!desc) return null;
  const d = desc.toLowerCase();
  if (d.includes('libertadores')) return 'libertadores';
  if (d.includes('sudamericana')) return 'sula';
  if (d.includes('relegation')) return 'rebaixamento';
  return null;
}

// Cores das zonas (hex espelhando forest / status-info / status-danger do tema)
export const FUTEBOL_ZONE_COLOR: Record<Exclude<FutebolZone, null>, string> = {
  libertadores: '#0a3d2e',
  sula: '#1a5fb4',
  rebaixamento: '#b8341c',
};
export const FUTEBOL_ZONE_LABEL: Record<Exclude<FutebolZone, null>, string> = {
  libertadores: 'Libertadores',
  sula: 'Sul-Americana',
  rebaixamento: 'Rebaixamento',
};

/**
 * Estado de acesso ao módulo Futebol.
 *
 * Desde a 173 (#576) o teste é do Stripe: 3 dias, com cartão no checkout.
 * Abrir o módulo não larga mais relógio, e quem está logado sem acesso e sem
 * relógio antigo é `locked`. `expired` ficou só para quem teve o teste antigo
 * (48 horas, ou dado pelo sócio) e ele acabou.
 */
export type FutebolAccessState = 'anon' | 'locked' | 'trial' | 'expired' | 'subscribed';
export interface FutebolAccess {
  state: FutebolAccessState;
  unlocked: boolean;
  /**
   * O teste é o com cartão do Stripe: o fim (`trial_ends_at`) é a data da
   * primeira cobrança. Opcional porque chega ausente de resposta antiga em
   * cache e de ambiente sem a 173.
   */
  com_cartao?: boolean;
  /**
   * A pessoa ainda pode começar o teste de 3 dias no checkout. A tela não
   * promete teste quando é falso. Ausente = falso: na dúvida, não prometer.
   */
  teste_disponivel?: boolean;
  /**
   * Dias arredondados para cima. Nenhuma tela lê mais — `tempo-de-teste.ts`
   * decide a unidade a partir das horas. Continua no contrato porque o banco
   * sobe antes do bundle: até o deploy do frontend, e depois dele para quem
   * está com a página aberta ou com o JS antigo em cache, existe navegador
   * pedindo este campo.
   */
  days_left: number | null;
  /**
   * Horas arredondadas para cima. É a unidade do teste de 48 horas, e chega
   * nula de resposta antiga em cache ou de ambiente sem a migration 136 —
   * `tempo-de-teste.ts` cai para `trial_ends_at` nesse caso.
   */
  hours_left: number | null;
  trial_ends_at: string | null;
  /**
   * Assinante que cancelou: até quando o acesso vale (#589). Só informação —
   * quem tira o acesso é o webhook do cancelamento. Opcional porque chega
   * ausente de resposta antiga em cache e de ambiente sem a 175.
   */
  acesso_ate?: string | null;
}

/**
 * O acesso de quem não está logado: o que a `get_futebol_access` devolve para
 * uma sessão anônima, e o padrão de quando ela não devolve nada.
 *
 * Exportado porque o front também precisa dele ANTES de perguntar ao banco —
 * ver `useFaixaDeAcesso`, que decide na primeira pintura se a faixa de convite
 * ocupa espaço. Uma segunda cópia daquele lado sairia do lugar no dia em que
 * este contrato mudasse.
 */
export const ACESSO_ANONIMO: FutebolAccess = {
  state: 'anon',
  unlocked: false,
  days_left: null,
  hours_left: null,
  trial_ends_at: null,
};

export interface FutebolTeamSeason {
  form: string | null;
  played_total: number | null; played_home: number | null; played_away: number | null;
  wins_total: number | null; wins_home: number | null; wins_away: number | null;
  draws_total: number | null; draws_home: number | null; draws_away: number | null;
  loses_total: number | null; loses_home: number | null; loses_away: number | null;
  goals_for_avg_total: number | null; goals_for_avg_home: number | null; goals_for_avg_away: number | null;
  goals_against_avg_total: number | null; goals_against_avg_home: number | null; goals_against_avg_away: number | null;
  clean_sheet_total: number | null; clean_sheet_home: number | null; clean_sheet_away: number | null;
  failed_to_score_total: number | null;
  biggest_streak_wins: number | null; biggest_streak_loses: number | null;
  penalty_total: number | null; penalty_scored_pct: number | null;
}

export type ProfileScope = 'geral' | 'casa' | 'fora';

export interface FutebolScopeResult {
  scope: ProfileScope;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  avg_gf: number;
  avg_ga: number;
  over25_pct: number;
  btts_pct: number;
}

export interface FutebolScopeStats {
  scope: ProfileScope;
  games: number;
  avg_possession: number | null;
  avg_shots: number | null;
  avg_shots_on_goal: number | null;
  avg_corners: number | null;
  avg_yellow: number | null;
  avg_xg: number | null;
  avg_xg_against: number | null;
}

export interface FutebolTeamProfile {
  team: { team_id: number; team_name: string | null; team_logo: string | null } | null;
  results: FutebolScopeResult[];
  stats_avg: FutebolScopeStats[];
}

export interface FutebolTeamMarket {
  games: number;
  avg_gf: number;
  avg_ga: number;
  over25_pct: number;
  btts_pct: number;
}

export interface FutebolMatchupMarkets {
  home?: FutebolTeamMarket;
  away?: FutebolTeamMarket;
}

export interface FutebolMatchupTendencies {
  home: FutebolTeamSeason | null;
  away: FutebolTeamSeason | null;
}

export interface FutebolOddsRow {
  market_key: 'match_winner' | 'over_under' | 'btts' | 'double_chance' | 'asian_handicap';
  market_label: string;
  outcome_label: string;
  outcome_order: number;
  line: number | null;
  pinnacle_odd: number | null;
  avg_odd: number | null;
  /** Mediana discreta das odds observadas na janela usada pela consulta. */
  reference_odd: number | null;
  best_odd: number;
  best_book: string;
  n_books: number;
  pin_open: number | null;
  pin_close: number | null;
}

export interface FutebolPrediction {
  has_prediction: boolean;
  predicted_winner_name: string | null;
  advice: string | null;
  prob_home_pct: number | null;
  prob_draw_pct: number | null;
  prob_away_pct: number | null;
  cmp_form_home: number | null; cmp_form_away: number | null;
  cmp_att_home: number | null; cmp_att_away: number | null;
  cmp_def_home: number | null; cmp_def_away: number | null;
  cmp_poisson_home: number | null; cmp_poisson_away: number | null;
  cmp_h2h_home: number | null; cmp_h2h_away: number | null;
  cmp_goals_home: number | null; cmp_goals_away: number | null;
  cmp_total_home: number | null; cmp_total_away: number | null;
}

export interface FutebolOddsBoardRow extends FutebolOddsRow {
  fixture_id: number;
  home_team_id: number;
  away_team_id: number;
  home_team_name: string;
  away_team_name: string;
  competition: string;
  kickoff_utc: string | null;
  status_short: string | null;
}

// ── Motor de Score (backend / BigQuery → fact_value_opportunities) ──
// O Score agora é calculado no backend (pipeline dbt do Mateus). O front lê pronto.
export interface FutebolValueBoardRow {
  fixture_id: number;
  home_team_id: number;
  away_team_id: number;
  home_team_name: string;
  away_team_name: string;
  competition: string;
  kickoff_utc: string | null;
  status_short: string | null;
  market: string;          // 'match_winner' | 'goals_over_under'
  outcome: string;         // 'Home'|'Draw'|'Away' | 'Over'|'Under'
  line_value: number | null; // linha do Over/Under; null no 1X2
  edge: number;
  /**
   * A vantagem com que a linha foi PUBLICADA, e não a do apito (`edge`).
   *
   * As duas divergem porque o board é reconstruído: a linha sai com −1%, é
   * exibida e alertada, e no apito está em −2,5%. Para decidir o que o
   * assinante VIU — o corte de valor no histórico — vale a de publicação; a do
   * apito é a última leitura, e usá-la esconderia linha que apareceu na tela.
   *
   * As três RPCs devolvem. No board, e no detalhe enquanto o jogo não começou,
   * ela é a própria `edge`: a linha está viva, e a vantagem corrente é a que
   * está publicada agora. Vem indefinida só contra um banco anterior à 146.
   */
  edge_publicacao?: number | null;
  best_odd: number;
  best_book: string;
  avg_odd: number;
  n_casas: number;
  janela_usada: string;    // t15m | t1h | t24h
  prob_justa_fechamento: number; // "Chance" (prob justa devigada) 0..1
  score_versao: FutebolScoreVersion;
  pts_premissas: number;
  penalidades: number;
  score: number;           // 0..100
  faixa: string;           // 'Alta' | 'Média' | 'Baixa'
  evidencias: string[];    // "por quê" (montado no backend); usar a 1ª na lista
  /**
   * Quantas checagens ficaram sem resposta por falta de dado. NÃO desconta
   * nota (ADR 0003: dado faltante diagnostica, não penaliza). Ver
   * `futebol-sem-dado.ts` — nunca renderizar como penalidade.
   */
  premissas_sem_dado: number | null;
}

// ── O que foi ALERTADO no Telegram (public.daily_opportunity_picks, ver 091) ──
// Fonte separada do board de propósito: o mart é full-refresh e re-escolhe a
// janela de odds, então o pick que saiu às 10h pode não estar mais lá à noite.
// Isto é o registro do que a pessoa recebeu, não do que fechou.
export interface FutebolAlertedPick {
  game_day: string;           // YYYY-MM-DD (dia do jogo, BRT)
  fixture_id: number;
  market: string | null;      // null nas linhas antigas sem pick estruturado
  outcome: string | null;
  line_value: number | null;
  bet_description: string;    // rótulo exatamente como foi enviado
  betting_market: string | null;
  league: string | null;      // slug da competição (mesmo do board)
  match_description: string;  // "Coritiba × Palmeiras" (fallback de nome)
  odds: number;               // odd do momento do envio
  janela_usada: string | null;
  // Números do instante do envio. Vêm null nas enviadas antes da migration 091:
  // o pipeline sobrescreve a janela e destrói chance/valor/Score da manhã, então
  // não há de onde recuperar — a tela mostra "—" nesses casos.
  score: number | null;
  faixa: string | null;
  edge: number | null;
  prob_justa_fechamento: number | null;
  sent_at: string;
}

/**
 * O placar de um jogo que o COLETOR já fechou (migration 152).
 *
 * Só status terminal com placar. É fato, e não leitura point-in-time: nota,
 * faixa e vantagem continuam vindo do espelho, que é a foto do apito.
 */
export interface FutebolPlacarFresco {
  fixture_id: number;
  status_short: string;
  goals_home: number;
  goals_away: number;
}

/**
 * O que o detalhe do jogo recebe: as linhas de valor, e as saídas que o corte de
 * valor removeu (#432).
 *
 * Duas listas, e não uma lista marcada, por causa do que cada uma pode virar na
 * tela. As de `linhas` viram Score, faixa, chance e valor. As `cortadas` não
 * viram nada: chegam como `Saida` — mercado, lado e linha —, sem Score e sem
 * vantagem, porque o que não chega não é exibido por engano. A presença da
 * saída nesta lista é toda a informação, e é o bastante para a folha parar de
 * ler a ausência de linha de valor como "não houve preço coletado".
 */
export interface FutebolFixtureValueComCortadas {
  linhas: FutebolFixtureValueRow[];
  cortadas: Saida[];
}

export interface FutebolFixtureValueRow {
  market: string;            // 'match_winner' | 'goals_over_under'
  outcome: string;
  outcome_order: number;
  line_value: number | null;
  edge: number;
  best_odd: number;
  best_book: string;
  avg_odd: number;
  n_casas: number;
  janela_usada: string;
  prob_justa_fechamento: number;
  score_versao: FutebolScoreVersion;
  pts_premissas: number;
  penalidades: number;
  penalidades_especificas_pts: number;
  score: number;
  faixa: string;
  /** A vantagem da foto de nascimento. Ver `FutebolValueBoardRow.edge_publicacao`. */
  edge_publicacao?: number | null;
  modelo_api_concorda: boolean;
  linha_sharp_confirma: boolean;
  // "por quê", avisos e contras já vêm prontos do backend (montados a partir dos flags das premissas)
  evidencias: string[];
  avisos: string[];
  contras: string[];        // premissas-chave que NÃO bateram (pontos de atenção)
  /**
   * Quantas checagens ficaram sem resposta por falta de dado.
   *
   * ⚠️ NÃO juntar com `contras` nem com `avisos`. `contras` são premissas que
   * FORAM avaliadas e não bateram; esta é o contrário — nem deu para avaliar.
   * E `avisos` carregam desconto de pontos, que este não tem.
   * Ver `futebol-sem-dado.ts`.
   */
  premissas_sem_dado: number | null;
}

export interface FutebolScorer {
  player_id: number;
  player_name: string;
  team_name: string | null;
  goals: number;
}

export interface FutebolCardLeader {
  player_id: number;
  player_name: string;
  team_name: string | null;
  yellow: number;
  red: number;
}

export interface FutebolLeaders {
  scorers: FutebolScorer[];
  cards: FutebolCardLeader[];
}

export const futebolDataService = {
  async getFixtures(
    competition: Competition,
    season: number,
    round?: string | null
  ): Promise<FutebolFixture[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixtures', {
        p_competition: competition,
        p_season: season,
        p_round: round ?? null,
      });
      if (error) throw error;
      return (data || []) as FutebolFixture[];
    });
  },

  /**
   * Jogos de UM dia (fuso BRT) em todas as ligas. Uma chamada no lugar das N do
   * useFutebolFixturesMulti (uma por liga, temporada inteira): o pior dia do mart
   * são 33 jogos em 16 KB, contra ~850 KB das 8 chamadas antigas.
   */
  async getFixturesByDay(day: string, competitions?: string[] | null): Promise<FutebolFixtureByDay[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixtures_by_day', {
        p_day: day,
        p_competitions: competitions ?? null,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureByDay[];
    });
  },

  /** Dias com jogo num intervalo, com contagem. Alimenta a régua de datas sem baixar jogo. */
  async getFixtureDays(from: string, to: string): Promise<FutebolFixtureDay[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_days', {
        p_from: from,
        p_to: to,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureDay[];
    });
  },

  /**
   * Competições e temporadas presentes no mart. Fonte de verdade do que existe, no
   * lugar das listas fixas do front (que escondiam a champions_league e as
   * temporadas 2025 de La Liga, Premier, Libertadores e Sul-Americana).
   */
  async getCompetitions(): Promise<FutebolCompetitionInfo[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_competitions');
      if (error) throw error;
      return (data || []) as FutebolCompetitionInfo[];
    });
  },

  /**
   * Mapa de premissas do jogo nos 5 mercados. Funciona onde o preço não existe:
   * as premissas cobrem os 6.597 jogos do mart (1.177 futuros), enquanto odd só
   * aparece a partir de T−24h.
   */
  async getFixturePremissas(fixtureId: number): Promise<FutebolFixturePremissas[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_premissas', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolFixturePremissas[];
    });
  },

  /** Contrato de motivos da saída cotada nos cinco mercados (migration 109). */
  async getFixtureReasonContract(fixtureId: number): Promise<FutebolFixtureReasonContractRow[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_reason_contract', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureReasonContractRow[];
    });
  },

  /** Desde quando cada saída está publicada (issue #300). */
  async getFixtureDisponibilidade(fixtureId: number): Promise<FutebolFixtureDisponibilidade[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_disponivel_desde', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureDisponibilidade[];
    });
  },

  /** Números que embasam as premissas (campanha casa/fora, gols por jogo, forma, tabela). */
  async getFixtureNumeros(fixtureId: number): Promise<FutebolFixtureNumeros[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_numeros', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureNumeros[];
    });
  },

  /** O valor que cada premissa comparou, direto do mart (#464). Vazio é normal. */
  async getFixtureInsumos(fixtureId: number): Promise<FutebolFixtureInsumo[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_insumos', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureInsumo[];
    });
  },

  /**
   * O jogo a jogo dos dois times, sem filtro de competição (#350).
   *
   * ⚠️ 40 por lado, e NÃO 10, embora a janela mais larga do modelo seja 10.
   *
   * O corte de 10 aqui parecia economia e era regressão: quem recorta a janela é
   * o CRITÉRIO, no front, e as premissas dos outros mercados ainda recortam por
   * COMPETIÇÃO — elas não declaram `competicoes`, e o padrão é o conservador, até
   * a #361 render conserto. Elas filtram a competição do confronto DENTRO do que
   * chega, então com 10 jogos misturados um gráfico que mostrava a temporada
   * passava a mostrar quatro ou cinco partidas, calado.
   *
   * O teto vive na consulta e a janela vive na premissa. Baixar o teto ao tamanho
   * da maior janela amarra os dois, e aí mudar quantos jogos se busca muda calado
   * o que cada premissa afirma.
   */
  async getFixtureHistorico(fixtureId: number, max = 40): Promise<FutebolFixtureHistorico[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_historico', {
        p_fixture_id: fixtureId,
        p_max: max,
      });
      if (error) throw error;
      return (data || []) as FutebolFixtureHistorico[];
    });
  },

  async getFixtureDetail(fixtureId: number): Promise<FutebolFixtureDetail> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_detail', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || { fixture: null }) as FutebolFixtureDetail;
    });
  },

  async getFixtureInjuries(fixtureId: number): Promise<FutebolInjury[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_injuries', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolInjury[];
    });
  },

  async getH2H(homeId: number, awayId: number): Promise<FutebolH2HMeeting[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_h2h', {
        p_home_id: homeId,
        p_away_id: awayId,
      });
      if (error) throw error;
      return (data || []) as FutebolH2HMeeting[];
    });
  },

  async getFixtureExtras(fixtureId: number): Promise<FutebolFixtureExtras> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_extras', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || { events: [], player_stats: [], form_home: [], form_away: [], h2h: [], lineups: [], lineup_players: [] }) as FutebolFixtureExtras;
    });
  },

  async getAccess(): Promise<FutebolAccess> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_access');
      if (error) throw error;
      return (data || ACESSO_ANONIMO) as FutebolAccess;
    });
  },

  async getStandings(competition: Competition, season: number): Promise<FutebolStandingRow[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_standings_official', {
        p_competition: competition,
        p_season: season,
      });
      if (error) throw error;
      return (data || []) as FutebolStandingRow[];
    });
  },

  async getTeamProfile(teamId: number, competition: Competition, season: number): Promise<FutebolTeamProfile> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_team_profile', {
        p_team_id: teamId,
        p_competition: competition,
        p_season: season,
      });
      if (error) throw error;
      return (data || { team: null, results: [], stats_avg: [] }) as FutebolTeamProfile;
    });
  },

  async getMatchupMarkets(
    homeId: number,
    awayId: number,
    competition: Competition,
    season: number
  ): Promise<FutebolMatchupMarkets> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_matchup_markets', {
        p_home_id: homeId,
        p_away_id: awayId,
        p_competition: competition,
        p_season: season,
      });
      if (error) throw error;
      return (data || {}) as FutebolMatchupMarkets;
    });
  },

  async getTeamSeason(teamId: number, competition: Competition, season: number): Promise<FutebolTeamSeason | null> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_team_season', {
        p_team_id: teamId,
        p_competition: competition,
        p_season: season,
      });
      if (error) throw error;
      return (data && Object.keys(data).length ? data : null) as FutebolTeamSeason | null;
    });
  },

  // Tendências por mercado: reusa as season stats oficiais dos dois times (em
  // paralelo). O modelo Poisson roda no front (utils/futebol-tendencias.ts).
  async getMatchupTendencies(
    homeId: number,
    awayId: number,
    competition: Competition,
    season: number
  ): Promise<FutebolMatchupTendencies> {
    const [home, away] = await Promise.all([
      this.getTeamSeason(homeId, competition, season),
      this.getTeamSeason(awayId, competition, season),
    ]);
    return { home, away };
  },

  async getFixturePrediction(fixtureId: number): Promise<FutebolPrediction | null> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_prediction', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      const row = (data || [])[0];
      return (row || null) as FutebolPrediction | null;
    });
  },

  async getFixtureOdds(fixtureId: number): Promise<FutebolOddsRow[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_fixture_quotes', {
        p_fixture_id: fixtureId,
      });
      if (error) throw error;
      return (data || []) as FutebolOddsRow[];
    });
  },

  async getOddsBoard(): Promise<FutebolOddsBoardRow[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_odds_board');
      if (error) throw error;
      return (data || []) as FutebolOddsBoardRow[];
    });
  },

  /**
   * Os mercados que estão fora da VITRINE — não fora do board.
   *
   * A lista vem do banco (migrations 116 e 119) e não de constante, porque
   * devolver um mercado à tela tem de ser um UPDATE e não um release, e porque
   * o Telegram roda em outro runtime e precisa ler a MESMA fonte.
   *
   * Vem com a DATA em que cada mercado saiu, e é ela que separa a linha que foi
   * publicada e vista da que nunca esteve na tela. Sem a data o histórico
   * devolvia o mercado escondido no dia seguinte.
   *
   * ⚠️ Falha em silêncio, de propósito. O `withRetry` trata "função não existe"
   * como erro definitivo, então um front publicado antes da migration mataria o
   * board inteiro por causa de uma leitura de configuração. Sem a lista o
   * comportamento é o de hoje — nada escondido —, que é degradação e não
   * regressão. Ver prop-play-predictor#324.
   */
  async getVitrine(): Promise<MercadoOculto[]> {
    const agora = Date.now();
    if (mercadosOcultosCache && agora < mercadosOcultosCache.expiraEm) {
      return mercadosOcultosCache.valor;
    }
    try {
      const { data, error } = await supabaseClient.rpc('get_futebol_vitrine');
      if (error) throw error;
      const valor = (
        (data || []) as { market: string; oculto_desde: string; oculto_ate?: string | null }[]
      ).map((linha) => ({
        market: linha.market,
        ocultoDesde: linha.oculto_desde,
        // Ausente antes da migration 145: o período conta como aberto, que é
        // exatamente o comportamento de antes.
        ocultoAte: linha.oculto_ate ?? null,
      }));
      mercadosOcultosCache = { valor, expiraEm: agora + MERCADOS_OCULTOS_TTL_MS };
      return valor;
    } catch {
      // Degrada em DOIS degraus, e a ordem importa.
      //
      // 1) A RPC antiga, que existe desde a 116: dá os nomes, sem a data. É o
      //    caso do front publicado antes da migration 119 — e sem este degrau
      //    ele mostraria hoje o mercado que o produto retirou, que é pior do
      //    que a régua velha.
      // 2) Sem nem isso, o último valor bom; sem ele, o fallback compilado.
      //
      // Nos dois degraus a data sai vazia, e a regra do painel lê isso
      // como "esconde de hoje em diante, não toca no passado" — exatamente o
      // comportamento anterior a esta mudança. Degradação, não regressão.
      try {
        const { data, error } = await supabaseClient.rpc('get_futebol_mercados_ocultos');
        if (error) throw error;
        return ((data || []) as string[]).map((market) => ({ market, ocultoDesde: null }));
      } catch {
        return (
          mercadosOcultosCache?.valor ??
          VITRINE_FALLBACK.map((market) => ({ market, ocultoDesde: null }))
        );
      }
    }
  },

  /**
   * Só os nomes, e só dos mercados fora da vitrine AGORA — para quem decide
   * sobre o presente. O mercado que já voltou (migration 145) fica de fora.
   */
  async getMercadosOcultos(): Promise<string[]> {
    return ocultosAgora(await this.getVitrine());
  },

  /**
   * O corte de valor por mercado (migration 144): a linha que paga abaixo do
   * limiar sai da vitrine, com a data em que o corte passou a valer.
   *
   * Mora no banco pelo mesmo motivo da vitrine — o Telegram precisa ler a MESMA
   * fonte, e mudar o limiar tem de ser UPDATE e não release.
   *
   * ⚠️ Falha em silêncio e FECHADA, que é o contrário do que parece natural. O
   * `withRetry` trata "função não existe" como erro definitivo, então lançar aqui
   * mataria o board inteiro por uma leitura de configuração. Mas cair para lista
   * vazia mostraria a linha que o produto decidiu tirar. O escuro usa o último
   * valor bom e, sem ele, o `CORTE_FALLBACK` compilado, sem data — que a regra
   * lê como "de hoje em diante, sem tocar no passado".
   */
  async getLimiaresDeValor(): Promise<LimiarDeValor[]> {
    const agora = Date.now();
    if (limiaresCache && agora < limiaresCache.expiraEm) {
      return limiaresCache.valor;
    }
    try {
      const { data, error } = await supabaseClient.rpc('get_futebol_limiar_valor');
      if (error) throw error;
      const valor = (
        (data || []) as { market: string; limiar: number | string; vigente_desde: string }[]
      ).map((linha) => ({
        market: linha.market,
        // `numeric` pode chegar como texto, dependendo da serialização.
        limiar: Number(linha.limiar),
        vigenteDesde: linha.vigente_desde,
      }));
      // Um limiar ilegível deixaria aquele mercado sem corte. Melhor o escuro.
      if (valor.some((l) => typeof l.market !== 'string' || !Number.isFinite(l.limiar))) {
        throw new Error('limiar de valor ilegível');
      }
      limiaresCache = { valor, expiraEm: agora + MERCADOS_OCULTOS_TTL_MS };
      return valor;
    } catch {
      return (
        limiaresCache?.valor ??
        CORTE_FALLBACK.map((l) => ({ market: l.market, limiar: l.limiar, vigenteDesde: null }))
      );
    }
  },

  async getValueBoard(): Promise<FutebolValueBoardRow[]> {
    return withRetry(async () => {
      const [{ data, error }, ocultos, limiares] = await Promise.all([
        supabaseClient.rpc('get_futebol_value_board'),
        this.getMercadosOcultos(),
        this.getLimiaresDeValor(),
      ]);
      if (error) throw error;
      return filtrarCorteDeValor(
        filtrarMercadosOcultos(
          normalizeFutebolScoreRows<FutebolValueBoardRow>(data || []),
          ocultos,
        ),
        limiares,
      );
    });
  },

  /**
   * O board de um período JÁ PASSADO, na versão que estava viva NO APITO.
   *
   * Não é o mesmo dado que `getValueBoard` filtrado por data, e a diferença é o
   * ponto inteiro desta função. O board é reconstruído do zero a cada execução e
   * não expurga jogo encerrado, então a linha de um jogo de junho continua sendo
   * reavaliada com o dado de hoje. Medido em produção: 97% das versões do
   * histórico nasceram DEPOIS do apito, em média 668 horas depois.
   *
   * Ou seja, ler o passado pelo board mostra a nota recalculada semanas depois,
   * e não a que foi publicada. Isto aqui lê a foto do apito. Ver migration 101 e
   * a ADR 0009 do `analytics-engineering`.
   *
   * Devolve o MESMO tipo do board de propósito: as duas RPCs têm as mesmas
   * colunas na mesma ordem, então a tela não precisa saber de onde veio a linha.
   *
   * Datas em `YYYY-MM-DD`, dia BRT, inclusivas nas duas pontas.
   *
   * ⚠️ NÃO aplica `filtrarMercadosOcultos`, e isso é decisão, não esquecimento.
   * O histórico é o registro do que foi PUBLICADO e visto: até o Handicap sair
   * da vitrine ele apareceu na tela, e o assinante pode ter apostado nele.
   * Escondê-lo aqui reescreveria o passado dele e mudaria a performance exibida.
   * Ver prop-play-predictor#324.
   *
   * O corte de valor (migration 144) segue a mesma regra pelo mesmo motivo: ele
   * entra POR DATA no `mergeBoardAndHistory`, e não aqui.
   */
  async getValueHistory(from: string, to: string): Promise<FutebolValueBoardRow[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_value_history', {
        p_from: from,
        p_to: to,
      });
      if (error) throw error;
      return normalizeFutebolScoreRows<FutebolValueBoardRow>(data || []);
    });
  },

  /**
   * O que foi ALERTADO no Telegram nos últimos 90 dias (dia do jogo, BRT).
   * Sem dia = todos, porque o front precisa saber QUAIS dias tiveram alerta pra
   * montar o seletor de dias (o mart não guarda dia antigo). São poucas linhas.
   * Ver migration 091.
   */
  async getAlertedPicks(day?: string): Promise<FutebolAlertedPick[]> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_alerted_picks', {
        p_day: day ?? null,
      });
      if (error) throw error;
      return (data || []) as FutebolAlertedPick[];
    });
  },

  /**
   * O placar dos jogos que o coletor já fechou.
   *
   * Chamada com os ids que a tela já tem na mão: é uma leitura pequena e
   * pontual, para o painel não esperar o espelho recarregar para dizer se a
   * oportunidade foi green ou red (migration 152). O parâmetro é um array num
   * POST de RPC, e não filtro de PostgREST: não passa por URL nem cai no corte
   * padrão de mil linhas.
   */
  async getPlacarFresco(fixtureIds: number[]): Promise<FutebolPlacarFresco[]> {
    if (fixtureIds.length === 0) return [];
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_placar_fresco', {
        p_fixture_ids: fixtureIds,
      });
      if (error) throw error;
      return (data || []) as FutebolPlacarFresco[];
    });
  },

  /**
   * As linhas de valor do jogo, e as que o corte de valor removeu.
   *
   * O mercado fora da vitrine não entra em nenhuma das duas listas: ali some o
   * mercado INTEIRO, que é outro regime, e a prateleira do detalhe já o esconde
   * pelo catálogo. O corte só decide entre as linhas de mercado que está na
   * vitrine, e por isso ele roda depois.
   */
  async getFixtureValue(fixtureId: number): Promise<FutebolFixtureValueComCortadas> {
    return withRetry(async () => {
      const [{ data, error }, ocultos, limiares] = await Promise.all([
        supabaseClient.rpc('get_futebol_fixture_value', { p_fixture_id: fixtureId }),
        this.getMercadosOcultos(),
        this.getLimiaresDeValor(),
      ]);
      if (error) throw error;
      const naVitrine = filtrarMercadosOcultos(
        normalizeFutebolScoreRows<FutebolFixtureValueRow>(data || []),
        ocultos,
      );
      const { passam, cortadas } = separaNoCorteDeValor(naVitrine, limiares);
      return {
        linhas: passam,
        // Reduzida à SAÍDA de propósito (#432): o Score e a vantagem da linha
        // cortada não atravessam esta fronteira, então nenhuma tela consegue
        // exibi-los por engano. Ver `separaNoCorteDeValor`.
        cortadas: cortadas.map((l) => ({
          market: l.market,
          outcome: l.outcome,
          line_value: l.line_value,
        })),
      };
    });
  },

  /**
   * A FOTO DE NASCIMENTO das oportunidades publicadas num período, para o placar
   * da metodologia dos sócios (migration 133).
   *
   * ⚠️ Devolve o BOARD, e não a vitrine: mercado oculto vem junto, de propósito,
   * porque decidir se ele volta é uma das decisões que o placar sustenta. Quem
   * quiser a leitura do produto recorta depois — o contrário do que
   * `getFixtureValue` faz, e por isso este método NÃO chama
   * `filtrarMercadosOcultos`.
   *
   * ⚠️ Restrita a sócio no banco: para quem não é, a RPC levanta exceção. A tela
   * já está atrás do portão, então o erro aqui é sinal de rota exposta.
   *
   * A RPC devolve o que TOCA o período pelos dois eixos — jogo dentro da janela
   * ou detecção dentro dela. Escolher o eixo é da tela.
   */
  async getOportunidadesPublicadas(de: string, ate: string): Promise<LinhaPublicada[]> {
    return withRetry(async () => {
      // Uma resposta só, em JSON, e não linha a linha: a API corta resposta de
      // várias linhas em 1.000, e o período padrão passa de 3.000. Cortada, a
      // tela recebia só os jogos mais distantes — todos por jogar — e dizia que
      // nada tinha liquidado (migration 137).
      const { data, error } = await supabaseClient.rpc('get_futebol_placar_da_metodologia', {
        p_de: de,
        p_ate: ate,
      });
      if (error) throw error;
      return (data || []) as LinhaPublicada[];
    });
  },

  async getLeaders(competition: Competition, season: number): Promise<FutebolLeaders> {
    return withRetry(async () => {
      const { data, error } = await supabaseClient.rpc('get_futebol_leaders', {
        p_competition: competition,
        p_season: season,
      });
      if (error) throw error;
      return (data || { scorers: [], cards: [] }) as FutebolLeaders;
    });
  },
};
