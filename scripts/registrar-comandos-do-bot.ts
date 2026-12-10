// ============================================================================
// registrar-comandos-do-bot.ts — o menu de comandos do Betinho, nos dois idiomas
// ============================================================================
// #623. O Telegram mostra a descrição de cada comando no idioma do aparelho da
// pessoa, se o bot registrou aquele idioma com `setMyCommands` e
// `language_code`. Sem registro para um idioma, ele mostra o padrão.
//
// O padrão (sem `language_code`) é o português, que é a base de hoje; o
// espanhol é registrado com `language_code: "es"`, que vale para es-CO, es-PE,
// es-419 e qualquer outra variante.
//
// As descrições vêm do catálogo do bot (shared/mensagens/*/idioma.ts), então o
// menu e as mensagens não divergem. O NOME dos comandos é o mesmo nos dois.
//
// ── COMO RODAR ──────────────────────────────────────────────────────────────
// Uma vez por bot (staging e produção), sempre que a lista mudar:
//
//   TELEGRAM_BOT_TOKEN=<token> npx deno@2 run --no-lock --allow-net \
//     --allow-env=TELEGRAM_BOT_TOKEN scripts/registrar-comandos-do-bot.ts
//
// Com `--ensaio` no fim, só mostra o que registraria, sem chamar o Telegram.
// ============================================================================

import { comandosDoMenu } from "../supabase/functions/telegram-webhook/idioma.ts";
import { IDIOMA_PADRAO, IDIOMAS } from "../supabase/functions/shared/contexto-da-pessoa.ts";

const ensaio = Deno.args.includes("--ensaio");
const token = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";

if (!ensaio && !token) {
  console.error("Falta TELEGRAM_BOT_TOKEN (ou rode com --ensaio).");
  Deno.exit(1);
}

for (const idioma of IDIOMAS) {
  const corpo: Record<string, unknown> = { commands: comandosDoMenu(idioma) };
  // O padrão vai sem language_code: é o que aparece para qualquer aparelho
  // em língua que o bot não registrou.
  if (idioma !== IDIOMA_PADRAO) corpo.language_code = idioma;

  if (ensaio) {
    console.log(JSON.stringify(corpo, null, 2));
    continue;
  }

  const resposta = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const json = await resposta.json();
  console.log(`${idioma}: ${resposta.status} ${JSON.stringify(json)}`);
  if (!json.ok) Deno.exit(1);
}
