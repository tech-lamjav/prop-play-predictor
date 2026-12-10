// Testes do registro do menu do Betinho (shared/comandos-do-bot.ts).
import { assert, assertEquals } from "./_assert.ts";
import {
  comandosDoMenu,
  pedidosDoMenu,
  registrarComandosDoBot,
} from "../shared/comandos-do-bot.ts";
import { comandosDoMenu as doWebhook } from "../telegram-webhook/idioma.ts";

type Chamada = { url: string; corpo: Record<string, unknown> };

function telegramFalso(respostas: Array<{ status: number; body: unknown } | Error>) {
  const chamadas: Chamada[] = [];
  let i = 0;
  const buscar = ((url: string, init?: RequestInit) => {
    chamadas.push({ url, corpo: JSON.parse(String(init?.body)) });
    const r = respostas[i++];
    if (r instanceof Error) return Promise.reject(r);
    return Promise.resolve(new Response(JSON.stringify(r.body), { status: r.status }));
  }) as typeof fetch;
  return { buscar, chamadas };
}

Deno.test("menu: o webhook e o registro usam a mesma lista", () => {
  assertEquals(doWebhook("es"), comandosDoMenu("es"));
});

Deno.test("pedidos: português sem language_code, espanhol com 'es', mesmos nomes", () => {
  const pedidos = pedidosDoMenu();
  const pt = pedidos.find((p) => p.idioma === "pt")!;
  const es = pedidos.find((p) => p.idioma === "es")!;
  assertEquals(pt.corpo.language_code, undefined);
  assertEquals(es.corpo.language_code, "es");
  const nomes = (c: unknown) => (c as Array<{ command: string }>).map((x) => x.command);
  assertEquals(nomes(pt.corpo.commands), nomes(es.corpo.commands));
  assert(nomes(es.corpo.commands).includes("idioma"), "o /idioma está no menu");
});

Deno.test("registro: chama setMyCommands uma vez por idioma com o token", async () => {
  const { buscar, chamadas } = telegramFalso([
    { status: 200, body: { ok: true, result: true } },
    { status: 200, body: { ok: true, result: true } },
  ]);
  const r = await registrarComandosDoBot("TOKEN123", buscar);
  assertEquals(chamadas.length, pedidosDoMenu().length);
  assert(chamadas.every((c) => c.url === "https://api.telegram.org/botTOKEN123/setMyCommands"));
  assert(r.every((x) => x.ok), "tudo ok");
});

Deno.test("registro: um idioma falhando não impede o outro e aparece no resultado", async () => {
  const { buscar, chamadas } = telegramFalso([
    { status: 401, body: { ok: false, description: "Unauthorized" } },
    new Error("rede caiu"),
  ]);
  const r = await registrarComandosDoBot("x", buscar);
  assertEquals(chamadas.length, 2, "tentou os dois idiomas");
  assertEquals(r[0].ok, false);
  assertEquals(r[0].descricao, "Unauthorized");
  assertEquals(r[1].status, 0);
  assert(r[1].descricao?.includes("rede caiu") === true);
});
