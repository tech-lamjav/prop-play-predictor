// Testes dos recibos de registro em português e espanhol (telegram-webhook/recibo.ts, #625).
import { assert, assertEquals } from "./_assert.ts";
import {
  numeroDeExemplo,
  tetoDoValor,
  textoDoRecibo,
  textoDoReciboDaOportunidade,
} from "../telegram-webhook/recibo.ts";
import { confirmationKeyboard } from "../telegram-webhook/keyboards.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";

// O Intl usa espaço inseparável entre símbolo e número.
const plano = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

const CO: ContextoDaPessoa = { idioma: "es", fuso: "America/Bogota", moeda: "COP" };

const aposta = {
  bet_type: "single",
  sport: "Futebol",
  league: "CO - Liga BetPlay",
  match_description: "Millonarios vs Nacional",
  bet_description: "Más de 2.5 goles",
  odds: 1.85,
  stake_amount: 20000,
  potential_return: 37000,
};

Deno.test("recibo pt: igual ao de sempre, em real", () => {
  const t = plano(textoDoRecibo({ ...aposta, stake_amount: 50, potential_return: 92.5 }));
  assert(t.includes("🎯 *Aposta Registrada com Sucesso!*"));
  assert(t.includes("• *Esporte:* Futebol (CO - Liga BetPlay)"));
  assert(t.includes("• *Odds:* 1.85"));
  assert(t.includes("• *Valor:* R$ 50,00"), t);
  assert(t.includes("• *Retorno Potencial:* R$ 92,50"), t);
});

Deno.test("recibo es: espanhol, peso sem centavos, cuota com ponto", () => {
  const t = plano(textoDoRecibo(aposta, CO));
  assert(t.includes("¡Apuesta registrada!"));
  assert(t.includes("• *Deporte:* Fútbol (CO - Liga BetPlay)"), "esporte traduzido na leitura");
  assert(t.includes("• *Partido:* Millonarios vs Nacional"));
  assert(t.includes("• *Apuesta:* Más de 2.5 goles"), "descrição como registrada");
  assert(t.includes("• *Cuota:* 1.85"), "cotação com ponto");
  assert(t.includes("• *Monto:* $ 20.000"), t);
  assert(t.includes("• *Retorno posible:* $ 37.000"), t);
  assert(!t.includes("R$"), "nada de real para a Colômbia");
  assert(!/Aposta|Valor|Jogo/.test(t), "sem rótulo em português");
});

Deno.test("recibo es: múltipla vira combinada e a sequência entra", () => {
  const t = textoDoRecibo({ ...aposta, bet_type: "multiple" }, CO, "🔥 5 días seguidos");
  assert(t.includes("• *Tipo:* Combinada"));
  assert(t.includes("🔥 5 días seguidos"));
});

Deno.test("recibo da oportunidade: pt e es, escapando HTML", () => {
  const pick = { bet_description: "Over 2.5 <gols>", match_description: "A & B", odds: "2" };
  const pt = plano(textoDoReciboDaOportunidade(pick, 50));
  assert(pt.includes("Registrado no Betinho!"));
  assert(pt.includes("R$ 50,00 · odd 2 · retorno R$ 100,00"), pt);
  assert(pt.includes("Over 2.5 &lt;gols&gt;") && pt.includes("A &amp; B"));
  assert(pt.includes("https://www.smartbetting.app/bets") && !pt.includes("idioma="));

  const es = plano(textoDoReciboDaOportunidade(pick, 20000, CO));
  assert(es.includes("¡Registrada en Betinho!"));
  assert(es.includes("$ 20.000 · cuota 2 · retorno $ 40.000"), es);
  assert(es.includes("https://www.smartbetting.app/bets?idioma=es"), "link abre em espanhol");
});

Deno.test("teclado do recibo: es sem emoji e com o site em espanhol", () => {
  const kb = confirmationKeyboard("bet-9", "es");
  const [g, r] = kb.inline_keyboard[0];
  const [e, v] = kb.inline_keyboard[1];
  assertEquals([g.text, r.text, e.text, v.text], ["Ganada", "Perdida", "Editar", "Ver bankroll"]);
  assertEquals(g.callback_data, "settle:bet-9:won", "mesmo handler nos dois idiomas");
  assertEquals(e.url, "https://www.smartbetting.app/bets?edit=bet-9&idioma=es");
  assertEquals(v.url, "https://www.smartbetting.app/bets?idioma=es");
  assertEquals(confirmationKeyboard("bet-9").inline_keyboard[0][0].text, "✅ Green");
});

Deno.test("valor de exemplo e teto pela moeda", () => {
  assertEquals(numeroDeExemplo(CONTEXTO_PADRAO), "50");
  assertEquals(numeroDeExemplo(CO), "20.000");
  assertEquals(tetoDoValor(CONTEXTO_PADRAO), 1_000_000, "o teto de sempre em real");
  assert(tetoDoValor(CO) >= 100_000_000, "uma aposta de 2 milhões de pesos passa");
});
