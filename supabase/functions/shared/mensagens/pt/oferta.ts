// A oferta depois que o teste do futebol acaba (notify-futebol-oferta, item 12).
// HTML do Telegram; o nome chega já escapado.
//
// Texto aprovado pelo dono do produto em 17/09/2026. Tom sóbrio, sem urgência e
// sem convite a apostar (LC 224/2025), e o caminho para parar de receber vem no
// corpo. ⚠️ SEM PREÇO no texto, de propósito e nos dois idiomas: o preço é o da
// página de assinatura, na moeda em que a pessoa é cobrada — um valor em real
// numa mensagem para a Colômbia seria preço errado.

export const oferta = {
  mensagem: (p: { nome: string | null }): string =>
    [
      `⚽ <b>${p.nome || "E aí"}, seu teste do futebol terminou.</b>`,
      "",
      "Enquanto ele estava de pé, você viu as oportunidades do dia com a nota de cada uma e o motivo por trás dela — a mesma leitura que a gente usa por dentro.",
      "",
      "O acesso está pausado. Para voltar a ver, é só assinar.",
      "",
      "Não quer mensagem sobre planos? Manda /ofertas que eu paro.",
    ].join("\n"),
  botao: "Ver os planos do futebol",
};
