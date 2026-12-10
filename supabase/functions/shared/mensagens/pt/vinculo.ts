// O vínculo entre a conta do site e o Telegram: boas-vindas e os becos do
// caminho. Texto em Markdown do Telegram (parse_mode "Markdown").

export const vinculo = {
  /** Primeira das duas mensagens de boas-vindas: o valor em três linhas. */
  boasVindas: (p: { nome?: string | null }): string =>
    [
      `✅ *Conectado${p.nome ? `, ${p.nome}` : ""}!* Eu sou o Betinho.`,
      "",
      "A partir de agora, por aqui você:",
      "📸 registra apostas por print, texto ou áudio",
      "📊 acompanha seu ROI real, liquidação e banca",
      "📬 recebe as oportunidades do dia e avisos",
    ].join("\n"),

  /**
   * Segunda mensagem: o pedido da primeira aposta, com exemplo copiável. O
   * momento-aha é registrar a primeira aposta em menos de 5 minutos.
   */
  primeiraAposta: (p: { valor: string }): string =>
    [
      "*Bora registrar sua primeira aposta?*",
      "",
      "Manda um print da aposta (1 por print — se faltar o valor, escreve na mesma mensagem), ou copia e adapta:",
      "",
      `\`Flamengo x Palmeiras - Flamengo vence - Odd 1.85 - ${p.valor}\``,
    ].join("\n"),

  linkExpirado:
    "Esse link de conexão expirou. Volte ao site e clique em *Conectar meu Telegram* de novo — ou vincule pelo número abaixo.",

  falhaAoVincular:
    "Não consegui vincular sua conta agora — volte ao site e tente de novo.",

  pedirContato: [
    "Para continuar, preciso confirmar seu telefone e vincular sua conta.",
    "Toque em *Enviar meu número* abaixo para compartilhar seu contato.",
  ].join("\n"),

  /** Rótulo do botão que compartilha o contato. Botão nunca leva emoji. */
  botaoEnviarNumero: "Enviar meu número",

  contatoSemNumero:
    "Não consegui identificar seu número de telefone. Tente novamente.",

  contaNaoEncontrada:
    "Não encontrei sua conta com esse número. Responda com o contato novamente ou fale com o suporte.",
};
