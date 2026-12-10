// ============================================================
// registrar-comandos-do-bot — registra o menu do Betinho no Telegram
// ============================================================
// Usa o TELEGRAM_BOT_TOKEN que já está nos segredos do Supabase, então o
// registro funciona em staging e em produção sem que alguém precise pegar o
// token no @BotFather. Chamar uma vez depois do deploy, e de novo sempre que
// a lista de comandos (shared/comandos-do-bot.ts) mudar.
//
// Proteção: header `x-cron-secret` == env CRON_SECRET, como os jobs de cron.
// Segredos (env): TELEGRAM_BOT_TOKEN, CRON_SECRET.
//
// Como chamar pelo SQL Editor do Supabase (usa os segredos do vault que os
// crons já usam; a resposta aparece em net._http_response):
//
//   select net.http_post(
//     url := replace(
//       (select decrypted_secret from vault.decrypted_secrets where name = 'notify_opportunities_url'),
//       'notify-opportunities', 'registrar-comandos-do-bot'),
//     headers := jsonb_build_object(
//       'Content-Type', 'application/json',
//       'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_opportunities_cron_secret')
//     ),
//     body := '{}'::jsonb
//   );
//
//   -- alguns segundos depois:
//   select status_code, content from net._http_response order by id desc limit 1;
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { registrarComandosDoBot } from "../shared/comandos-do-bot.ts";

const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";
const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!TELEGRAM_BOT_TOKEN) return json({ error: "TELEGRAM_BOT_TOKEN ausente" }, 500);

  const resultados = await registrarComandosDoBot(TELEGRAM_BOT_TOKEN);
  const ok = resultados.every((r) => r.ok);
  console.log(JSON.stringify({ evento: "registrar_comandos_do_bot", ok, resultados }));
  return json({ ok, resultados }, ok ? 200 : 502);
});
