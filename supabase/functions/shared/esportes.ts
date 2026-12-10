// ============================================================================
// shared/esportes.ts — o nome do esporte gravado, lido em outro idioma
// ============================================================================
// #625. O extrator grava o esporte em português (é a lista padronizada do
// prompt, e o site e os relatórios agrupam por ela). Esta tabela só muda a
// LEITURA no recibo em espanhol. Fica fora de `mensagens/` porque as chaves
// são português gravado, não texto do Betinho — a guarda contra voseo lê o
// catálogo inteiro e acusaria "Basquete" como espanhol.
// ============================================================================

export const ESPORTE_EM_ESPANHOL: Readonly<Record<string, string>> = {
  "Futebol": "Fútbol",
  "Basquete": "Baloncesto",
  "Tênis": "Tenis",
  "Futebol Americano": "Fútbol americano",
  "Futsal": "Fútbol sala",
  "Vôlei": "Voleibol",
  "Boxe": "Boxeo",
  "Hóquei no Gelo": "Hockey sobre hielo",
  "Beisebol": "Béisbol",
  "Golfe": "Golf",
  "Tênis de Mesa": "Tenis de mesa",
  "Handebol": "Balonmano",
  "Corrida de Cavalos": "Carreras de caballos",
  "Críquete": "Críquet",
  "Futebol Australiano": "Fútbol australiano",
  "Esqui": "Esquí",
  "Biatlo": "Biatlón",
  "Automobilismo": "Automovilismo",
  "Vôlei de Praia": "Vóley playa",
  "Natação": "Natación",
};
