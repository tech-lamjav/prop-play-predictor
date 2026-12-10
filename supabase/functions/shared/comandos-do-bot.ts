// ============================================================
// comandos-do-bot.ts — o menu de comandos do Betinho, nos dois idiomas
// ============================================================
// O Telegram mostra a descrição de cada comando no idioma do aparelho da
// pessoa, se o bot registrou aquele idioma com `setMyCommands` e
// `language_code`. Sem registro para um idioma, ele mostra o padrão.
//
// O padrão (sem `language_code`) é o português; o espanhol vai com
// `language_code: "es"`, que vale para es-CO, es-PE, es-419 e outras variantes.
//
// Dois caminhos usam o mesmo registro:
// - a função `registrar-comandos-do-bot`, que usa o token já guardado no
//   Supabase (ninguém precisa pegar o token no @BotFather);
// - o script `scripts/registrar-comandos-do-bot.ts`, para rodar à mão.
import { IDIOMA_PADRAO, IDIOMAS, type Idioma } from "./contexto-da-pessoa.ts";
import { mensagens } from "./mensagens/index.ts";

export type Comando = { command: string; description: string };

/**
 * Os comandos do menu, na ordem em que aparecem, com a descrição no idioma
 * pedido. O NOME do comando é o mesmo em todos os idiomas.
 */
export function comandosDoMenu(idioma: Idioma): Comando[] {
  const c = mensagens(idioma).idioma.comandos;
  return [
    { command: "mensagens", description: c.mensagens },
    { command: "idioma", description: c.idioma },
    { command: "silenciar", description: c.silenciar },
    { command: "lembretes", description: c.lembretes },
    { command: "resumo", description: c.resumo },
    { command: "ofertas", description: c.ofertas },
  ];
}

/** O corpo de `setMyCommands` de cada idioma; o padrão vai sem language_code. */
export function pedidosDoMenu(): Array<{ idioma: Idioma; corpo: Record<string, unknown> }> {
  return IDIOMAS.map((idioma) => {
    const corpo: Record<string, unknown> = { commands: comandosDoMenu(idioma) };
    if (idioma !== IDIOMA_PADRAO) corpo.language_code = idioma;
    return { idioma, corpo };
  });
}

export type ResultadoDoRegistro = { idioma: Idioma; status: number; ok: boolean; descricao?: string };

/**
 * Registra o menu no Telegram, um idioma por vez. Não para no primeiro erro:
 * devolve o resultado de cada idioma, para quem chamou ver o que faltou.
 * O `fetch` entra como parâmetro para o teste rodar offline.
 */
export async function registrarComandosDoBot(
  token: string,
  buscar: typeof fetch = fetch,
): Promise<ResultadoDoRegistro[]> {
  const resultados: ResultadoDoRegistro[] = [];
  for (const { idioma, corpo } of pedidosDoMenu()) {
    try {
      const resposta = await buscar(`https://api.telegram.org/bot${token}/setMyCommands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      const json = await resposta.json().catch(() => ({}));
      resultados.push({
        idioma,
        status: resposta.status,
        ok: json?.ok === true,
        descricao: json?.description,
      });
    } catch (e) {
      resultados.push({ idioma, status: 0, ok: false, descricao: String(e) });
    }
  }
  return resultados;
}
