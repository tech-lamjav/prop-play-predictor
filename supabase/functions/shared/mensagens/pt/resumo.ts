// O resumo semanal (notify-weekly-summary) e a linha da sequência de
// disciplina (recibo e resumo). HTML do Telegram, exceto a linha do recibo,
// que é texto puro (vai em Markdown e em HTML).
//
// Tom de disciplina (LC 224): lidera por resultado e ROI, NUNCA taxa de
// acerto; a sequência celebra CONTROLE (banca em dia), nunca volume.

export const resumo = {
  cabecalho: "📊 <b>Seus últimos 7 dias</b>",
  /** Valores chegam formatados e já com sinal. */
  resultadoComUnidade: (p: { unidades: string; valor: string; roi: string }): string =>
    `Resultado: <b>${p.unidades}</b> (${p.valor}) · ROI <b>${p.roi}</b>`,
  resultado: (p: { valor: string; roi: string }): string =>
    `Resultado: <b>${p.valor}</b> · ROI <b>${p.roi}</b>`,
  volume: (p: { n: number }): string => `${p.n} apostas liquidadas`,
  melhorMercado: (p: { mercado: string }): string => ` · melhor mercado: <b>${p.mercado}</b>`,

  positiva:
    "Fechou no positivo. O que importa agora é entender <b>o que sustentou isso</b> — quais mercados e stakes puxaram o resultado — pra repetir com consistência, não por sorte.",
  neutra:
    "Variação controlada — nem lucro nem prejuízo relevante. Bom momento pra <b>afinar</b>: onde você foi eficiente e onde deixou valor na mesa.",
  negativa:
    "Semana negativa faz parte — o que separa quem evolui é o <b>processo</b>, não o placar de 7 dias. Antes da próxima sequência, vale revisar <b>stake, volume e escolha de mercado</b> com calma. Sem correr atrás do prejuízo.",

  botaoVerBanca: "Ver minha banca",
  botaoSilenciar: "Silenciar resumo",
  /** Resposta ao "Silenciar resumo". */
  silenciado: "Ok, sem mais resumos semanais. Pra voltar: /resumo",

  /** A linha do recibo no marco da sequência. */
  sequenciaNoRecibo: (p: { dias: number }): string => `🔥 ${p.dias}º dia seguido com a banca em dia`,
  /** A linha do resumo semanal. */
  sequenciaNoResumo: (p: { dias: number }): string =>
    `🔥 Sequência viva: <b>${p.dias} dias</b> de banca em dia`,
};
