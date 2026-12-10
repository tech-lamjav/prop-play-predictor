// A liquidação: o "fechei sua aposta" da auto-liquidação, o digest de várias,
// a pergunta "como foi?" (com placar ou genérica) e as respostas dos botões
// Green/Red, Corrigir e Parar lembretes. HTML do Telegram.
//
// Os textos dinâmicos (aposta, times) chegam JÁ ESCAPADOS, e o dinheiro chega
// formatado na moeda da pessoa. A cotação chega como número: ponto sempre.

type Veredito = "won" | "lost" | "void" | "half_won" | "half_lost";

export const liquidacao = {
  /** Separador do placar: "2×1" em português. */
  separadorDoPlacar: "×",

  /** "🏁 Flamengo <b>2×1</b> Palmeiras — encerrado (1×1 no tempo normal)". */
  placar: (p: { casa: string; fora: string; placar: string; tempoNormal?: string | null }): string =>
    `🏁 ${p.casa} <b>${p.placar}</b> ${p.fora} — encerrado${
      p.tempoNormal ? ` <i>(${p.tempoNormal} no tempo normal)</i>` : ""
    }`,

  suaAposta: (p: { aposta: string; valor: string; odd: number; retorno: string }): string =>
    `Sua aposta: <b>${p.aposta}</b>\n${p.valor} · odd ${p.odd} · retorno ${p.retorno}`,

  perguntaBateu: "Pelo placar, essa <b>bateu</b> ✅ Confirma?",
  perguntaNaoBateu: "Pelo placar, essa <b>não bateu</b> ❌ Confirma?",
  perguntaComoFoi: "E aí, como foi?",

  /** O lembrete sem placar no banco. `jogo` já vem em negrito ou vazio. */
  generica: (p: { jogo: string; aposta: string }): string =>
    `⏱️ Seu jogo já deve ter terminado:\n\n${p.jogo}${p.aposta}\n\nComo foi?`,

  /** O cabeçalho e a linha de resultado da auto-liquidação, por veredito. */
  fechada: {
    won: {
      cabecalho: "✅ <b>Fechei sua aposta: green!</b>",
      resultado: (p: { valor: string }) => `Lucro: <b>+${p.valor}</b> · banca atualizada 📊`,
    },
    lost: {
      cabecalho: "❌ <b>Fechei sua aposta: red.</b>",
      resultado: (p: { valor: string }) =>
        `Prejuízo: <b>−${p.valor}</b> · faz parte. Banca atualizada 📊`,
    },
    void: {
      cabecalho: "↔️ <b>Fechei sua aposta: anulada (push).</b>",
      resultado: (p: { valor: string }) =>
        `A linha bateu em cheio — valor devolvido: <b>${p.valor}</b>`,
    },
    half_won: {
      cabecalho: "✅ <b>Fechei sua aposta: meio green!</b>",
      resultado: (p: { valor: string }) =>
        `Metade ganhou, metade voltou. Lucro: <b>+${p.valor}</b> · banca atualizada 📊`,
    },
    half_lost: {
      cabecalho: "❌ <b>Fechei sua aposta: meio red.</b>",
      resultado: (p: { valor: string }) =>
        `Metade voltou, metade perdeu. Prejuízo: <b>−${p.valor}</b> · banca atualizada 📊`,
    },
  } as Record<Veredito, { cabecalho: string; resultado: (p: { valor: string }) => string }>,

  linhaDaFechada: (p: { aposta: string; valor: string; odd: number }): string =>
    `<b>${p.aposta}</b> · ${p.valor} · odd ${p.odd}`,
  notaDaFechada: "<i>Liquidei pelo placar dos 90 minutos. Errei? Toca em Corrigir.</i>",

  // ── Digest (3+ fechadas no mesmo run) ──
  /** "2 green", "1 anulada": a contagem de cada veredito no cabeçalho. */
  contagem: (v: Veredito, n: number): string =>
    `${n} ${
      { won: "green", lost: "red", half_won: "meio green", half_lost: "meio red", void: n === 1 ? "anulada" : "anuladas" }[v]
    }`,
  digestCabecalho: (p: { n: number; contagem: string }): string =>
    `🏁 <b>Fechei ${p.n} apostas: ${p.contagem}</b>`,
  devolvida: "devolvida",
  saldo: (p: { valor: string }): string => `Saldo: <b>${p.valor}</b> · banca atualizada 📊`,
  notaDoDigest: "<i>Liquidei pelo placar dos 90 minutos. Errei alguma? Toca em Corrigir.</i>",
  apostaSemNome: "aposta",

  botoes: {
    green: "✅ Green",
    red: "❌ Red",
    outrasOpcoes: "Outras opções ↗",
    pararLembretes: "🔕 Parar lembretes",
    corrigir: "↩️ Corrigir",
    corrigirPeloSite: "Corrigir pelo site",
    verBanca: "Ver minha banca",
  },

  // ── Respostas dos botões (telegram-webhook/callbacks.ts) ──
  semMaisLembretes: "🔕 Ok, sem mais lembretes. Reative mandando /lembretes.",
  naoAcheiAposta: "Não achei essa aposta na sua conta.",
  naoEstaMaisLiquidada: "Essa aposta não está mais liquidada 👍",
  falhaAoDesfazer: "Deu ruim ao desfazer — tenta de novo.",
  /** A mensagem reescrita depois do Corrigir. `base` é aposta + jogo, escapados. */
  desfeita: (p: { base: string }): string =>
    `↩️ Desfeito — voltou pra pendente.\n\n${p.base}\n\nComo foi essa?`,
  alertaDesfeito: "↩️ Desfeito.",
  toqueNaoEntendido: "Não entendi esse toque 🤔",
  jaEstavaRegistrada: "Essa já estava registrada 👍",
  falhaAoRegistrar: "Deu ruim ao registrar — tenta de novo.",
  alertaGanha: "✅ Green registrado!",
  alertaPerdida: "❌ Red registrado.",

  /** O recibo da liquidação pelo botão. `base` é aposta + jogo, escapados. */
  registradaGanha: (p: { base: string; valor: string; url: string }): string =>
    `✅ <b>Green registrado!</b>\n\n${p.base}\nLucro: +${p.valor}\n\nBanca atualizada 📊 ${p.url}`,
  registradaPerdida: (p: { base: string; valor: string; url: string }): string =>
    `❌ <b>Red registrado.</b>\n\n${p.base}\nPrejuízo: −${p.valor}\n\nFaz parte. Banca atualizada 📊 ${p.url}`,
  registradaComo: (p: { base: string; status: string }): string =>
    `Registrada como <b>${p.status}</b>.\n\n${p.base}`,
  /** O nome do status gravado, para o "Registrada como". */
  nomeDoStatus: (status: string): string =>
    ({
      won: "green",
      lost: "red",
      void: "anulada",
      half_won: "meio green",
      half_lost: "meio red",
      cashout: "cashout",
      pending: "pendente",
    } as Record<string, string>)[status] ?? status,
};
