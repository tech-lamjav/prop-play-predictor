# Mapa de mensagens do bot — quando cada uma dispara

Toda mensagem que o Betinho pode mandar no Telegram, com gatilho, momento, teto e
opt-out. **Regra de ouro do produto: mensagem só existe se merecer existir** — dia
fraco = silêncio; usuário que ignora = para de receber.

## Recorrentes (automáticas)

| # | Mensagem | Gatilho | Quando chega | Teto anti-spam | Opt-out |
|---|---|---|---|---|---|
| 1 | **"✅ Fechei sua aposta: green/red"** (auto-liquidação; em espanhol "Cerré tu apuesta: ¡ganada!/perdida", #626) | Jogo da aposta terminou + match perfeito (mercado direto, placar no banco) | **~5–20 min após o apito** (placar entra ~5 min; carteiro roda a cada 15 min). Qualquer hora — quem apostou no jogo está acordado vendo o jogo | Compartilha o teto de **3 msgs de liquidação por usuário por rodada de 15 min**. **≥3 auto-liquidações no mesmo run → viram 1 DM digest** ("Fechei N apostas: X green · Y red" + Corrigir por aposta); a liquidação em si não tem teto | 🔕 botão / `/silenciar` |
| 2 | **"🏁 Placar X×Y — como foi?"** (jogo casado, mercado não-computável: múltipla, prop...; em espanhol o placar sai "2-1", #626) | Mesmo gatilho da #1, quando o bot não pode cravar | Mesmo momento da #1 | Mesmo teto da #1 + máx **2 lembretes por aposta** (gap 20h) | 🔕 |
| 3 | **"⏱️ Seu jogo já deve ter terminado — como foi?"** (genérico, sem placar no banco) | `match_date` passou há 3h+, ou aposta com 24h+ sem data de jogo | Só entre **09h–23h no relógio da pessoa** (#626; BRT para quem não tem fuso) | Mesmo teto da #1 + máx 2 por aposta (gap 20h) | 🔕 |
| 4 | **"⚽ As oportunidades de hoje"** (daily) | Cron **de hora em hora** (#628; agendamento da migration 180 aplicado à mão) | **10h do relógio de cada pessoa** (rodada atrasada entrega até 13h59 locais), no máximo 1x por dia local — e SÓ se houver pick acima do corte (Score ≥ 40). Sem pick = sem mensagem | Reativação (segmento B): **2 envios sem clique → para pra sempre** | 🔕 |
| 4a | **Registrar aposta** (botão "📋 Registrar" no daily #4) | Usuário toca no botão de um pick | Reativa (resposta ao toque): pergunta o valor por botões [1 unidade][½ unidade][Outro valor]; "Outro valor" = force_reply amarrado. Registra a aposta pendente → entra no loop da auto-liquidação (#1) | Reativa — só responde ao toque | n/a |
| 5 | **Confirmação de aposta registrada** | Usuário mandou print/texto | Imediato (resposta ao registro) | Reativa — só responde ao que o usuário fez | n/a |
| 6 | **Aviso de kickoff do bolão** (só pro DONO do bolão) | Jogo da Copa começando | No minuto do kickoff (:00/:30) | 1 por jogo por bolão | opt-in explícito do dono |
| 10 | **"📊 Seus últimos 7 dias"** (resumo semanal · item 04) | Cron de meia em meia hora, dom–ter UTC (#629; migration 181 aplicada à mão) | **Segunda 9h30 do relógio de cada pessoa** (antes do daily das 10h locais — narrativa passado→futuro; rodada atrasada entrega até 12h29), 1x/semana — e SÓ pra quem teve **≥2 apostas liquidadas** nos últimos 7 dias (rolling). Sem apostas = sem mensagem. Faixa por resultado (positiva/neutra/negativa); lidera por resultado+ROI, SEM taxa de acerto | 1×/semana por usuário (idempotência `weekly_summary_sent_at`, gap ~6d) | Botão "Silenciar resumo" na própria DM · `/resumo` reativa |

## One-shot (1x por usuário PRA SEMPRE — a #7 e a #8 no braço, a #12 no cron)

| # | Mensagem | Quando dispara | Quem controla |
|---|---|---|---|
| 7 | **"📋 Atualizamos seu histórico — seu ROI real"** (winback R1) | Uma única vez, após o backfill do histórico (3 curls do runbook) | Dev, manualmente |
| 8 | **"🏆 A Copa acabou — e com ela o bolão!"** (handoff da final) | Dia 19/07, após a final encerrar (guarda técnica impede antes) | Dev, manualmente (2 curls) |
| 12 | **"⚽ Seu teste do futebol terminou"** (oferta pós-teste) | **No ar desde 17/09/2026**, cron diário `notify-futebol-oferta` (`0 14 * * *` = 11h BRT). Sai 24h após o fim do teste, só entre 09h–23h **do relógio da pessoa** (#630; quem está fora fica para a próxima rodada sem gastar a reserva), no idioma dela e sem preço no texto, e só para quem começou o teste de 09/09/2026 em diante. Uma por pessoa, para sempre (`futebol_oferta_pos_teste_notifications`) | Opt-out: `/ofertas`, **e o `/silenciar` geral também cala**. Desligar o disparo: `select cron.unschedule('notify-futebol-oferta')`. ⚠️ O bloco do cron segue **comentado** na migration 150: ele foi rodado à mão em produção, de propósito, para o merge nunca ligar venda sozinho |

## Interno (não vai pra usuário)

| # | Mensagem | Gatilho |
|---|---|---|
| 9 | Alerta de coletor quebrado | 5 falhas consecutivas do ingest-fixtures → DM só pro admin |
| 11 | Alerta do ops-healthcheck | Cron diário 8h BRT: vault secret faltando em algum cron OU ≥3 falhas/5 execuções → DM só pro admin (`ops_config.admin_telegram_chat_id`). Sem problema = silêncio |

## O pior dia possível (teste de metralhadora)

Cenário extremo — dia da final, usuário com 3 apostas no jogo, no bolão e na lista do daily:

- 10h00 → oportunidades do dia (1 msg, se houver pick)
- ~19h20 (pós-apito) → até 3 liquidações/perguntas na primeira rodada do carteiro
- ~20h → handoff da final (1 msg, manual — o dev escolhe a hora)

**Total no pior caso: ~5 mensagens num dia de final de Copa** — todas com conteúdo
que o usuário quer receber (resultado das apostas dele + posição final dele). Em dia
normal: 0 a 2. O silêncio é parte do produto.

## Voz do Betinho (régua de escrita)

- **1:1 sobre UMA aposta do usuário** (liquidação, recibo, correção): **1ª pessoa** —
  "Fechei sua aposta", "eu fecho pra você". O Betinho é um assistente que age.
- **Relatório/análise** (daily, resumo semanal): **sóbrio-analítico**, sem 1ª pessoa —
  os números falam; nada de comemorar por ele nem lamentar por ele.
- Sempre: disciplina e controle (LC 224/2025), nunca "aposte mais"; emoji com
  parcimônia no corpo, **nunca em botão**; semana ruim = tom protetivo, sem cutucar métrica.

## Idioma, relógio e moeda de cada pessoa (#620)

O Betinho fala português ou espanhol, no relógio e na moeda de quem recebe.
Quem decide é **um lugar só**, o contexto da pessoa
(`supabase/functions/shared/contexto-da-pessoa.ts`); nenhuma mensagem lê idioma,
fuso ou moeda por conta própria.

- **Idioma:** o escolhido (site ou `/idioma`) → o país do cadastro (língua
  espanhola vira `es`, lusófona fica `pt`) → o idioma do aparelho no Telegram,
  só para quem não tem conta vinculada → português.
- **Fuso:** o do navegador, gravado na conta pelo site → o principal do país →
  Brasília.
- **Moeda:** a do país do cadastro, a mesma que o site usa para a banca.
- Sem sinal nenhum: português, Brasília e real — o que todo mundo recebia antes.
- O texto mora no catálogo do bot (`supabase/functions/shared/mensagens`), um
  arquivo por área em cada idioma. Mensagem em português sem par em espanhol
  **não compila**, e o espanhol passa pela guarda contra voseo do site.
- A régua de voz abaixo vale igual em espanhol: tratamento por *tú*, vocabulário
  do glossário (cuota, ganada/perdida, bankroll), emoji nunca em botão.
- O vínculo pelo site leva o idioma e o fuso da tela de onde a pessoa clicou; a
  conta herda os dois só se ainda não tiver.

- **Trocar o idioma:** pelo seletor do site (vai para a conta quando há alguém
  logado) ou pelo **`/idioma`** no bot, com um botão por idioma. A confirmação
  sai já no idioma novo. Os dois gravam em `users.idioma`; o site abre no
  idioma da conta onde o aparelho não tem escolha, e a escolha do aparelho
  continua ganhando naquele aparelho.
- **Menu de comandos do Telegram:** a descrição de cada comando aparece no
  idioma do aparelho. Os nomes não mudam. Registrar (ou atualizar) por bot com
  `scripts/registrar-comandos-do-bot.ts` — instruções no topo do arquivo.

| Mensagem | Idioma | Relógio local |
|---|---|---|
| Boas-vindas e erros de vínculo | ✅ #621 | n/a |
| `/idioma` e menu de comandos | ✅ #623 | n/a |
| Ajuda, limite do plano grátis, `/silenciar` `/lembretes` `/ofertas` `/resumo`, `/mensagens` e convite de conexão | ✅ #624 | n/a |
| Registro de aposta: recibo, teclado, pergunta do valor, registrar oportunidade (botões de unidade e "Outro valor") | ✅ #625 | limite diário vira à meia-noite local |
| Liquidação (#1, #2, #3): fechada, digest, "como foi?", genérica, Corrigir, Parar lembretes e o recibo do Green/Red | ✅ #626 | genérica só entre 09h e 23h locais |
| Alerta de oportunidade publicada ("⚽ Nova oportunidade") e o Registrar dele | ✅ #627 | hora do jogo, "hoje" e "amanhã" no fuso da pessoa |
| Diário de oportunidades (#4) | ✅ #628 | 10h locais, jogos do dia local, trava de 1 envio por dia local |
| Resumo semanal (#10) e a linha da sequência (recibo e resumo) | ✅ #629 | segunda 9h30 locais; o dia da sequência é o local |
| Oferta pós-teste (#12) | ✅ #630 | janela 09h–22h59 locais; cron de hora em hora opcional (migration 182) |

- **Registro em espanhol (#625):** o extrator aceita print, texto e áudio em
  espanhol e de casas de fora do Brasil. O Whisper recebe o idioma da pessoa. O
  que é GRAVADO não muda: `sport`, `league` e `betting_market` seguem as listas
  padronizadas em português (a liquidação e o site dependem delas), e a descrição
  da aposta fica no idioma em que a pessoa registrou. O recibo traduz só a
  leitura do esporte (`shared/esportes.ts`).
- **Valor em peso:** `parseStake` lê "20.000" como vinte mil (grupo de 3 dígitos =
  milhar), "20 mil", "20k" e "1.234,56". O teto acompanha a moeda
  (`tetoDoValor`): 1 milhão em real, proporcional ao valor de exemplo nas outras.
- **Alerta de publicação (#627):** os destinatários são agrupados por idioma +
  fuso e o texto é montado uma vez por grupo (`moldeDoAlerta`); por pessoa
  entram só os links. Em espanhol a linha de evidência (que vem do banco em
  português) sai da mensagem, e a faixa do Score passa por dicionário. O
  `?mode=report` mostra `grupos`. O link rastreado leva `l=es` fora da
  assinatura, e o `go` o repassa ao site como `?idioma=es`.
- **Registrar pelo botão em espanhol:** o pick é gravado uma vez, em português;
  a aposta de quem registra em espanhol leva o rótulo refeito em espanhol
  (`descricaoDoPick`) e o mercado canônico de sempre. Os dois rótulos
  liquidam — `tests/rotulo-do-palpite.test.ts` prova com o veredito.
- **Diário às 10h locais (#628):** o `notify-opportunities` roda de hora em hora
  e o planejador (`shared/planejador-local.ts`) libera quem passou das 10h do
  próprio relógio e ainda não recebeu no dia local. A trava é condicional no
  `last_sent_at` (duas rodadas sobrepostas não mandam duas vezes) e é devolvida
  se o envio não sai. ⚠️ O cron de hora em hora (migration 180, comentado) tem
  que ser aplicado JUNTO com o deploy: com o cron antigo (13:00 UTC), quem está
  a oeste de Brasília está antes das 10h locais e não recebe.
- **Relógio:** `shared/relogio.ts` é a régua única de dia e hora local, sempre
  pelo fuso nomeado (Chile e México trocam de horário; somar horas erra).

- **Links:** o link de uma mensagem em espanhol leva `?idioma=es`, e o site abre
  nele onde o aparelho não tem escolha (`shared/link-no-idioma.ts`). Os links em
  português ficam exatamente como eram.

## Regras transversais

- `users.settlement_reminders_muted` (🔕/`/silenciar`) cala **tudo** que é recorrente
  de liquidação e o winback/handoff também respeitam. `/lembretes` reativa.
- `users.weekly_summary_muted` é opt-out **independente** do resumo semanal (#10) —
  cala só ele, não a liquidação. (Cadência semanal ≠ diária, não soma metralhadora.)
- `users.futebol_ofertas_muted` (`/ofertas`) cala o que é **venda** (#12), e só isso.
  Chave separada de propósito: `settlement_reminders_muted` é serviço, e usar a
  mesma faria quem recusa oferta perder o lembrete da própria aposta — troca que a
  pessoa nunca pediu. ⚠️ Ainda **não** aparece no `/mensagens`; entra junto do item 17.
- `users.telegram_bloqueado_em` cala **tudo**, e não é escolha do produto: é o
  Telegram respondendo 403 porque a pessoa bloqueou o bot. Escrita por quem toma o
  403, some sozinha quando ela volta a falar com o bot. Existe porque sem ela o
  produto seguia tentando para sempre — e cada tentativa contava como enviada no
  funil de quem nunca receberia, diluindo a taxa de clique de todas as mensagens (#466).
- **`/mensagens`** é o centro de controle: lista os recorrentes com estado e toggles
  (liquidação e resumo; o daily é automático — para sozinho sem clique). Embrião do
  item 17 (preferências). `/silenciar`, `/lembretes` e `/resumo` seguem como atalhos.
- **Sequência de disciplina (item 18, flag `ops_config.streak_enabled` — nasce OFF):**
  não é mensagem nova — é UMA linha embutida nos recibos de registro (#5/#4a, só em
  milestone 5/10/20/30/50/100, 1x por dia) e no resumo semanal (#10, streak ≥5, nunca
  na semana negativa). Semântica anti-"aposte mais": dia sem aposta é NEUTRO (só >7
  dias vazios reseta); copy celebra CONTROLE ("banca em dia"), nunca volume.
- Toda mensagem tem evento no PostHog (enviada + clicada/corrigida) — a "taxa de
  incômodo" (mute + correções) é métrica acompanhável.
- **As campanhas de oportunidade têm uma terceira perna: a CHEGADA.** Clicar e chegar
  não são a mesma coisa — o `go` conta o clique e responde um 302 *antes* de o navegador
  pedir a página, então todo abandono no meio do caminho vinha sendo contado como visita.
  Quem liga as três é o `delivery_id`, que viaja no link e é devolvido ao site na URL de
  destino. Catálogo completo em `docs/catalogo-de-eventos.md`.
- Novas mensagens DEVEM entrar neste mapa antes de ir pra develop.
