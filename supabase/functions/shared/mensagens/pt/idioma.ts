// O /idioma e o menu de comandos do Telegram. Texto em HTML do Telegram.

export const idioma = {
  /** A pergunta do /idioma. Os botões são o nome de cada idioma na própria língua. */
  pergunta: "Em que idioma você quer que eu fale com você?",

  /** A confirmação, já no idioma novo: é ela que prova que a troca pegou. */
  confirmado: "Pronto, daqui pra frente eu falo com você em português.",

  /** O toque em botão de uma escolha que já era a atual. */
  jaEra: "Já estamos em português.",

  /** Alerta curto do toque no botão (answerCallbackQuery). */
  alertaTrocado: "Idioma trocado",

  /**
   * A descrição de cada comando no menu do Telegram. O NOME do comando não
   * muda com o idioma: os atalhos citados nas mensagens têm de funcionar para
   * todo mundo.
   */
  comandos: {
    mensagens: "O que eu te mando, e como silenciar",
    idioma: "Trocar o idioma",
    silenciar: "Parar os lembretes de liquidação",
    lembretes: "Voltar os lembretes de liquidação",
    resumo: "Ligar ou desligar o resumo semanal",
    ofertas: "Ligar ou desligar as mensagens sobre planos",
  },
};
