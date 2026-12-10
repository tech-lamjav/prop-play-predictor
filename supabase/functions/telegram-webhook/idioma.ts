// ============================================================
// idioma.ts — o /idioma do bot e o menu de comandos (#623)
// ============================================================
// PURO: monta teclado, lê o botão e lista os comandos. Quem grava na conta e
// fala com o Telegram é o index.ts / callbacks.ts. É o que deixa o teste rodar
// offline (supabase/functions/tests/idioma.test.ts).
//
// A escolha feita aqui vai para `users.idioma`, a mesma coluna que o seletor
// do site grava: os dois caminhos levam ao mesmo lugar, e o contexto da pessoa
// (shared/contexto-da-pessoa.ts) lê dali.
import {
  ehIdioma,
  IDIOMAS,
  NOME_DO_IDIOMA,
  type Idioma,
} from "../shared/contexto-da-pessoa.ts";

const PREFIXO = "idioma:";

/** Um botão por idioma, com o nome na própria língua e sem emoji. */
export function tecladoDeIdioma(): Array<Array<{ text: string; callback_data: string }>> {
  return [IDIOMAS.map((i) => ({ text: NOME_DO_IDIOMA[i], callback_data: `${PREFIXO}${i}` }))];
}

/** O idioma de um toque no teclado acima, ou nulo se o botão não é dele. */
export function idiomaDoBotao(data: string | null | undefined): Idioma | null {
  if (!data?.startsWith(PREFIXO)) return null;
  const valor = data.slice(PREFIXO.length);
  return ehIdioma(valor) ? valor : null;
}

/** Se o texto é o comando /idioma (com ou sem o @ do bot, como em grupo). */
export function ehComandoIdioma(texto: string): boolean {
  return /^\/idioma(@\w+)?$/i.test(texto.trim());
}

// O menu de comandos mora em shared/comandos-do-bot.ts, para a função
// `registrar-comandos-do-bot` e o script usarem a mesma lista.
export { comandosDoMenu } from "../shared/comandos-do-bot.ts";
