// Testes da conversa do bot (#624): ajuda, limite, atalhos e o link no idioma.
import { assert, assertEquals } from "./_assert.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { valorDeExemplo } from "../shared/formato-da-pessoa.ts";
import { resolverContexto } from "../shared/contexto-da-pessoa.ts";
import { noIdioma } from "../shared/link-no-idioma.ts";

const plano = (s: string) => s.replace(/\u00a0/g, " ");
const COLOMBIA = resolverContexto({ pais: "CO" });
const BRASIL = resolverContexto({ pais: "BR" });

Deno.test("ajuda em português: o texto de sempre", () => {
  const t = plano(mensagens("pt").conversa.ajuda({ valor: valorDeExemplo(BRASIL) }));
  assert(t.startsWith("🏀 *COMO ENVIAR SUAS APOSTAS:*"), "título");
  assert(t.includes('• Exemplo: [IMAGEM] + "100 reais"'), "exemplo de imagem");
  assert(t.includes("`Lakers vs Warriors - LeBron 25+ pontos - Odd 1.85 - R$ 50`"), "exemplo de texto");
});

Deno.test("ajuda em espanhol: captura, cuota com ponto e valor em peso", () => {
  const t = plano(mensagens("es").conversa.ajuda({ valor: valorDeExemplo(COLOMBIA) }));
  assert(t.startsWith("🏀 *CÓMO ENVIAR TUS APUESTAS:*"), "título");
  assert(t.includes("1 apuesta por captura"), "captura");
  assert(t.includes("Cuota 1.85 - $ 20.000`"), "exemplo");
  assert(!/print|aposta|valor\)/.test(t), "sem português");
});

Deno.test("limite diário: número e link nos dois idiomas", () => {
  const pt = mensagens("pt").conversa.limiteDiario({ limite: 3, url: "https://x/paywall" });
  const es = mensagens("es").conversa.limiteDiario({ limite: 3, url: "https://x/paywall?idioma=es" });
  assert(pt.includes("limite de 3 apostas grátis por dia"), "pt");
  assert(pt.endsWith("https://x/paywall"), "pt link");
  assert(es.includes("Usaste las 3 apuestas gratis del día"), "es");
  assert(es.endsWith("https://x/paywall?idioma=es"), "es link");
});

Deno.test("atalhos: todo comando citado na resposta existe nos dois idiomas", () => {
  // O nome do comando não muda com o idioma: quem lê em espanhol manda /lembretes.
  for (const idioma of ["pt", "es"] as const) {
    const c = mensagens(idioma).conversa;
    assert(c.lembretesSilenciados.includes("/lembretes"), `${idioma} silenciar`);
    assert(c.ofertasSilenciadas.includes("/ofertas"), `${idioma} ofertas`);
    assert(c.resumoSilenciado.includes("/resumo"), `${idioma} resumo`);
    assert(c.contaNaoAchadaNoBotao.includes("/start"), `${idioma} start`);
  }
});

Deno.test("link no idioma: espanhol leva ?idioma=es; português fica como era", () => {
  assertEquals(noIdioma("https://www.smartbetting.app/paywall", "es"), "https://www.smartbetting.app/paywall?idioma=es");
  assertEquals(noIdioma("https://www.smartbetting.app/bets?edit=1", "es"), "https://www.smartbetting.app/bets?edit=1&idioma=es");
  assertEquals(noIdioma("https://www.smartbetting.app/paywall", "pt"), "https://www.smartbetting.app/paywall");
  assertEquals(noIdioma("/relativo", "es"), "/relativo");
});
