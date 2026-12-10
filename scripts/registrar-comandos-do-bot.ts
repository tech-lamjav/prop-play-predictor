// ============================================================================
// registrar-comandos-do-bot.ts — o menu de comandos do Betinho, à mão
// ============================================================================
// #623. O caminho normal é a função `registrar-comandos-do-bot`, que usa o
// token já guardado no Supabase (veja o cabeçalho dela para chamar pelo SQL
// Editor). Este script é a alternativa para quem tem o token do @BotFather.
//
// ── COMO RODAR ──────────────────────────────────────────────────────────────
//   TELEGRAM_BOT_TOKEN=<token> npx deno@2 run --no-lock --allow-net \
//     --allow-env=TELEGRAM_BOT_TOKEN scripts/registrar-comandos-do-bot.ts
//
// Com `--ensaio` no fim, só mostra o que registraria, sem chamar o Telegram.
// ============================================================================

import {
  pedidosDoMenu,
  registrarComandosDoBot,
} from "../supabase/functions/shared/comandos-do-bot.ts";

const ensaio = Deno.args.includes("--ensaio");
const token = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";

if (ensaio) {
  for (const { corpo } of pedidosDoMenu()) console.log(JSON.stringify(corpo, null, 2));
  Deno.exit(0);
}

if (!token) {
  console.error("Falta TELEGRAM_BOT_TOKEN (ou rode com --ensaio).");
  Deno.exit(1);
}

const resultados = await registrarComandosDoBot(token);
for (const r of resultados) {
  console.log(`${r.idioma}: ${r.status} ${r.ok ? "ok" : r.descricao ?? "falhou"}`);
}
if (!resultados.every((r) => r.ok)) Deno.exit(1);
