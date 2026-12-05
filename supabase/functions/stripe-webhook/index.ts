import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@14.21.0";
import { prefixosDoPlano, statusDoPlano } from "../shared/concessoes.ts";
import {
  acessoDaSituacao,
  fimDoPeriodoDaFatura,
  fimDoTesteDaAssinatura,
  situacaoCrua,
} from "../shared/situacao-do-stripe.ts";
import { pagamentoDaFatura } from "../shared/pagamento-da-fatura.ts";
import { avisoDaFaturaRecusada } from "../shared/aviso-de-cobranca.ts";

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET') || '';

/**
 * Gera invite_code compatível com `bolao.service.ts > generateInviteCode`:
 * alfabeto custom sem caracteres ambíguos (I/O/0/1), sempre 6 chars.
 *
 * Substitui o `Math.random().toString(36).substring(2, 8).toUpperCase()` antigo
 * que (B4 do PR #140 review):
 *   1. Podia produzir <6 chars (Math.random dando valor com poucos dígitos)
 *   2. Tinha alfabeto diferente do gerado pelo frontend (caracteres ambíguos)
 *   3. Não tinha retry em colisão de UNIQUE
 */
function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem I/O/0/1
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * O que o Stripe creditou em reais por uma fatura paga em outra moeda.
 *
 * Mora na TRANSAÇÃO DE SALDO da cobrança, e não na fatura: é ali que o Stripe
 * registra o câmbio que ele mesmo fez. Usa o valor bruto convertido (antes da
 * taxa), que é o equivalente em reais do que o cliente pagou — o mesmo papel
 * que `amount_paid` cumpre numa fatura em real.
 *
 * Devolve nulo quando não consegue ler, e quem decide o que fazer com isso é o
 * módulo da fatura, que recusa em vez de estimar.
 */
async function creditadoEmReais(
  invoice: Stripe.Invoice,
): Promise<{ valorEmReais: number } | null> {
  try {
    let invoiceAny = invoice as any;
    let charge: Stripe.Charge | null = null;

    /*
     * ⚠️ O payload do evento segue a versão de API do ENDPOINT do webhook, e
     * não a do SDK. A partir da 2025-03-31.basil a fatura não traz mais
     * `charge` nem `payment_intent` (foram para `payments`), e sem eles o
     * câmbio nunca era lido: toda venda em peso caía em "sem valor creditado
     * em reais" e ficava fora do registro. Buscar a fatura de novo pelo SDK
     * devolve a forma da versão fixada aqui (2023-10-16), que ainda tem os dois.
     */
    if (!invoiceAny.charge && !invoiceAny.payment_intent && invoice.id) {
      invoiceAny = await stripe.invoices.retrieve(invoice.id);
    }

    const chargeId = typeof invoiceAny.charge === 'string' ? invoiceAny.charge : invoiceAny.charge?.id;
    if (chargeId) {
      charge = await stripe.charges.retrieve(chargeId, { expand: ['balance_transaction'] });
    } else {
      const paymentIntentId =
        typeof invoiceAny.payment_intent === 'string'
          ? invoiceAny.payment_intent
          : invoiceAny.payment_intent?.id;
      if (paymentIntentId) {
        const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
          expand: ['latest_charge.balance_transaction'],
        });
        charge = (pi.latest_charge as Stripe.Charge | null) ?? null;
      }
    }

    const transacao = charge?.balance_transaction as Stripe.BalanceTransaction | string | null | undefined;
    if (!transacao || typeof transacao === 'string') return null;
    if (transacao.currency?.toLowerCase() !== 'brl') return null;
    return { valorEmReais: transacao.amount / 100 };
  } catch (erro) {
    console.error('[Webhook] Nao foi possivel ler o valor creditado em reais:', erro);
    return null;
  }
}

serve(async (req) => {
  console.log('[Webhook] Request received');
  console.log('[Webhook] Method:', req.method);
  console.log('[Webhook] Headers:', Object.fromEntries(req.headers.entries()));
  
  try {
    const signature = req.headers.get('stripe-signature');
    console.log('[Webhook] Stripe signature present:', !!signature);
    
    if (!signature) {
      console.error('[Webhook] Missing stripe-signature header');
      return new Response(
        JSON.stringify({ error: 'Missing stripe-signature header' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.text();
    console.log('[Webhook] Body length:', body.length);
    let event: Stripe.Event;

    try {
      console.log('[Webhook] Verifying signature with secret:', webhookSecret ? 'Present' : 'Missing');
      // Use constructEventAsync for Deno/Edge Functions
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
      console.log('[Webhook] Signature verified successfully');
    } catch (err) {
      console.error('[Webhook] Signature verification failed:', err);
      return new Response(
        JSON.stringify({ error: 'Webhook signature verification failed' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    console.log('[Webhook] Supabase URL:', supabaseUrl ? 'Present' : 'Missing');
    console.log('[Webhook] Supabase Service Role Key:', supabaseKey ? 'Present' : 'Missing');
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('[Webhook] Received webhook event:', event.type);
    console.log('[Webhook] Event ID:', event.id);
    
    const statusUpdate = statusDoPlano;

    const getProductMetadataUpdate = (
      productType: string | undefined,
      subscription: Stripe.Subscription
    ): Record<string, unknown> => {
      const update: Record<string, unknown> = {};
      for (const prefix of prefixosDoPlano(productType)) {
        update[`${prefix}_period_end`] = subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000).toISOString()
          : null;
        update[`${prefix}_cancel_at`] = subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000).toISOString()
          : null;
        update[`${prefix}_cancel_at_period_end`] = subscription.cancel_at_period_end ?? false;
      }
      return update;
    };

    const getProductMetadataClear = (productType: string | undefined): Record<string, unknown> => {
      const clear: Record<string, unknown> = {};
      for (const prefix of prefixosDoPlano(productType)) {
        clear[`${prefix}_period_end`] = null;
        clear[`${prefix}_cancel_at`] = null;
        clear[`${prefix}_cancel_at_period_end`] = false;
      }
      return clear;
    };

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId;
        const productType = session.metadata?.productType;
        // bolaoId may come from metadata (checkout session) or client_reference_id (payment link)
        const bolaoId = session.metadata?.bolaoId || session.client_reference_id || null;

        console.log('[Webhook] Checkout session completed');
        console.log('[Webhook] Session ID:', session.id);
        console.log('[Webhook] ProductType:', productType);
        console.log('[Webhook] UserId:', userId);
        console.log('[Webhook] BolaoId:', bolaoId);
        console.log('[Webhook] Mode:', session.mode);

        // Bolão premium: one-time payment identified by bolaoId (UUID format)
        const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
        const isBolaoPayment = (productType === 'bolao_premium' && bolaoId) ||
          (session.mode === 'payment' && bolaoId && isUuid(bolaoId));

        if (isBolaoPayment && bolaoId) {
          // B1 — Hijack protection: bolaoId vem de metadata.bolaoId OU
          // client_reference_id, ambos controlados pelo cliente. UUIDs vazam
          // em links de convite. Sem validar ownership, atacante pode pagar
          // R$ 19,90 passando bolaoId de outro user e promover bolão alheio.
          // SELECT inclui owner_id pra checar antes do UPDATE.
          const { data: existingBolao } = await supabase
            .from('boloes')
            .select('id, owner_id')
            .eq('id', bolaoId)
            .maybeSingle();

          if (existingBolao && userId && existingBolao.owner_id !== userId) {
            console.error('[Webhook] ⚠️ HIJACK ATTEMPT: payer is not bolao owner', {
              bolaoId,
              payingUser: userId,
              actualOwner: existingBolao.owner_id,
              sessionId: session.id,
            });
            // Retorna 200 pra Stripe NÃO retentar (não é erro do nosso lado,
            // é fraude do atacante). Marcamos no body pra log/auditoria.
            return new Response(
              JSON.stringify({ received: true, hijack_attempt: true }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }

          if (existingBolao) {
            // Old flow: bolão was created before payment — just upgrade it
            const { error } = await supabase
              .from('boloes')
              .update({ is_premium: true, max_participants: 9999 })
              .eq('id', bolaoId);
            if (error) {
              console.error('[Webhook] Error upgrading bolão to premium:', error);
            } else {
              console.log('[Webhook] ✅ Bolão upgraded to premium:', bolaoId);
            }
          } else {
            // New flow: create the bolão now (user paid without prior creation)
            const bolaoName = session.metadata?.bolaoName || 'Bolão Copa 2026';
            const bolaoDescription = session.metadata?.bolaoDescription || null;

            // B4 — Retry on collision: invite_code é UNIQUE em boloes.
            // Se a primeira tentativa colidir, regenera e tenta de novo.
            // Max 3 tentativas pra evitar loop. Sucesso garante 1 INSERT atômico.
            let createError: { code?: string; message?: string } | null = null;
            let attempts = 0;
            const MAX_ATTEMPTS = 3;

            while (attempts < MAX_ATTEMPTS) {
              const inviteCode = generateInviteCode();
              const { error } = await supabase.from('boloes').insert({
                id: bolaoId,
                owner_id: userId || null,
                name: bolaoName,
                description: bolaoDescription,
                invite_code: inviteCode,
                is_premium: true,
                max_participants: 9999,
              });

              if (!error) {
                createError = null;
                console.log('[Webhook] ✅ Premium bolão created:', bolaoId, 'invite:', inviteCode);
                break;
              }

              // 23505 = unique_violation (Postgres). Verifica se foi
              // invite_code que colidiu (pode ser id, mas id é UUID pré-gerado
              // e não deveria colidir; se colidir, é bug maior — não retry).
              const isInviteCollision =
                error.code === '23505' &&
                (error.message?.includes('invite_code') ?? false);

              if (!isInviteCollision) {
                createError = error;
                console.error('[Webhook] Error creating premium bolão:', error);
                break;
              }

              attempts++;
              console.warn(`[Webhook] invite_code collision (attempt ${attempts}/${MAX_ATTEMPTS}), regenerating`);
            }

            if (!createError && attempts < MAX_ATTEMPTS) {
              // Add owner as member
              if (userId) {
                const { error: memberError } = await supabase.from('bolao_members').insert({
                  bolao_id: bolaoId,
                  user_id: userId,
                  role: 'owner',
                });
                if (memberError) {
                  // Bolão criado mas membership falhou — bug funcional silencioso
                  // (dono fica sem acesso). Log loud pra investigação manual.
                  console.error('[Webhook] ⚠️ Bolão created but owner membership failed', {
                    bolaoId, userId, error: memberError,
                  });
                }
              }
            } else if (attempts >= MAX_ATTEMPTS) {
              console.error('[Webhook] ❌ Failed to create bolão after 3 invite_code collisions', { bolaoId });
            }
          }

          // Record the purchase — upsert por stripe_session_id pra idempotência
          // (B2: Stripe retenta eventos. Sem upsert, 2 entregas = 2 rows.)
          if (userId) {
            const { error: subError } = await supabase
              .from('bolao_subscriptions')
              .upsert({
                user_id: userId,
                bolao_id: bolaoId,
                type: 'bolao_premium',
                stripe_session_id: session.id,
                status: 'active',
              }, { onConflict: 'stripe_session_id' });
            if (subError) console.error('[Webhook] Error recording purchase:', subError);
            else console.log('[Webhook] Purchase recorded for user:', userId);
          }
        } else if (userId) {
          // Plano de assinatura (entrada / essencial / completo e os nomes legados)
          const updateData = statusUpdate(productType, 'premium');
          console.log('[Webhook] Concedendo acesso:', Object.keys(updateData).join(', '), 'user:', userId);

          const { data, error } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', userId);

          if (error) {
            console.error('[Webhook] Error updating subscription status:', error);
          } else {
            console.log('[Webhook] ✅ Acesso concedido para user:', userId);
            console.log('[Webhook] Updated data:', JSON.stringify(data));
          }
        } else {
          console.warn('[Webhook] ⚠️ No userId or bolaoId found in session metadata');
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId;
        const productType = subscription.metadata?.productType;

        console.log(`Subscription ${event.type} - userId: ${userId}, status: ${subscription.status}, productType: ${productType}`);

        if (userId) {
          // A regra de acesso saiu daqui para `shared/situacao-do-stripe.ts`,
          // sem mudar: `active` e `trialing` liberam, o resto não, e situação
          // desconhecida não libera. Lá ela tem teste; aqui era um ternário
          // solto que ninguém exercitava.
          const status = acessoDaSituacao(subscription.status);
          const updateData: Record<string, unknown> = {
            ...statusUpdate(productType, status),
            /*
             * ⚠️ A situação CRUA, ao lado do achatamento e nunca no lugar dele.
             *
             * As colunas por produto são PORTÃO e só entendem premium e free;
             * gravar `past_due` nelas daria ou tiraria acesso de alguém. Mas
             * gravar só o achatamento DESTRUÍA a informação: cartão recusado
             * virava a mesma coisa que cancelado há um ano, e a tela não tinha
             * como achar quem ainda dá para salvar com uma conversa.
             */
            stripe_subscription_status: situacaoCrua(subscription.status),
            stripe_subscription_id: subscription.id,
            // Quando vem a primeira cobrança do teste com cartão (#575). Nula
            // fora do teste, para a tela não anunciar cobrança já feita.
            stripe_trial_ends_at: fimDoTesteDaAssinatura(subscription),
            subscription_product_type: productType || 'betinho',
            ...getProductMetadataUpdate(productType, subscription),
          };

          const { error } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', userId);

          if (error) {
            console.error('Error updating subscription access:', error);
          } else {
            console.log(`Acesso ${status} (${Object.keys(statusUpdate(productType, status)).join(', ')}) para user: ${userId}`);
          }
        } else {
          console.warn('No userId found in subscription metadata');
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId;
        const productType = subscription.metadata?.productType;

        if (userId) {
          console.log(`Deleting subscription for user: ${userId}, productType: ${productType}`);
          // Cancelar um plano tira TODOS os acessos que ele concedia — senão o
          // Essencial cancelado deixaria o Betinho ilimitado para trás.
          const updateData: Record<string, unknown> = {
            ...statusUpdate(productType, 'free'),
            // A situação crua do evento, que aqui é o cancelamento. Guardar
            // deixa a tela dizer "cancelada" em vez de só "sem acesso", que é
            // o mesmo que ela diria de um cartão recusado.
            stripe_subscription_status: situacaoCrua(subscription.status),
            // Cancelou no meio do teste: não há mais cobrança a anunciar.
            stripe_trial_ends_at: null,
            ...getProductMetadataClear(productType),
          };
          const { data: userRow } = await supabase
            .from('users')
            .select('stripe_subscription_id')
            .eq('id', userId)
            .single();
          if (userRow?.stripe_subscription_id === subscription.id) {
            updateData.stripe_subscription_id = null;
            updateData.subscription_product_type = null;
          }
          
          const { error } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', userId);
          
          if (error) {
            console.error('Error revoking subscription access:', error);
          } else {
            console.log(`Acesso revogado (${Object.keys(statusUpdate(productType, 'free')).join(', ')}) para user: ${userId}`);
          }
        }
        break;
      }

      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        const invoiceAny = invoice as any;
        const subscriptionId =
          (typeof invoice.subscription === 'string'
            ? invoice.subscription
            : invoice.subscription?.id) ||
          invoiceAny?.subscription_details?.subscription ||
          invoiceAny?.parent?.subscription_details?.subscription ||
          invoiceAny?.lines?.data?.[0]?.parent?.subscription_item_details?.subscription;

        // In newer Stripe payloads, subscription metadata can already be present on invoice
        // even when `invoice.subscription` is not set.
        const metadataUserId =
          invoiceAny?.subscription_details?.metadata?.userId ||
          invoiceAny?.parent?.subscription_details?.metadata?.userId ||
          invoiceAny?.lines?.data?.[0]?.metadata?.userId ||
          invoice.metadata?.userId;
        const metadataProductType =
          invoiceAny?.subscription_details?.metadata?.productType ||
          invoiceAny?.parent?.subscription_details?.metadata?.productType ||
          invoiceAny?.lines?.data?.[0]?.metadata?.productType ||
          invoice.metadata?.productType;
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;

        console.log('[Webhook] invoice.paid received');
        console.log('[Webhook] Invoice ID:', invoice.id);
        console.log('[Webhook] Subscription ID from invoice:', subscriptionId);
        console.log('[Webhook] User ID from invoice metadata:', metadataUserId);
        console.log('[Webhook] Product type from invoice metadata:', metadataProductType);
        console.log('[Webhook] Customer ID from invoice:', customerId);

        let userId: string | undefined = metadataUserId;
        let productType: string | undefined = metadataProductType;
        const linePriceId =
          invoiceAny?.lines?.data?.[0]?.pricing?.price_details?.price ||
          invoiceAny?.lines?.data?.[0]?.price?.id;

        if (!productType && linePriceId) {
          const analyticsPriceId =
            Deno.env.get('STRIPE_PRICE_ID_PLATFORM') ||
            Deno.env.get('STRIPE_PRICE_ID_ANALYTICS');
          const betinhoPriceId = Deno.env.get('STRIPE_PRICE_ID_BETINHO');
          const futebolPriceId = Deno.env.get('STRIPE_PRICE_ID_FUTEBOL');

          // O preço em peso (#568) é o mesmo plano em outra moeda.
          const ehPreco = (...ids: (string | undefined)[]) =>
            ids.some((id) => !!id && linePriceId === id);
          if (ehPreco(futebolPriceId, Deno.env.get('STRIPE_PRICE_ID_FUTEBOL_COP'))) {
            productType = 'futebol';
          } else if (ehPreco(analyticsPriceId, Deno.env.get('STRIPE_PRICE_ID_PLATFORM_COP'))) {
            productType = 'analytics';
          } else if (ehPreco(betinhoPriceId, Deno.env.get('STRIPE_PRICE_ID_BETINHO_COP'))) {
            productType = 'betinho';
          }

          console.log('[Webhook] linePriceId from invoice:', linePriceId);
          console.log('[Webhook] productType inferred from price:', productType || 'not inferred');
        }

        if (!userId && subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          userId = subscription.metadata?.userId;
          productType = productType || subscription.metadata?.productType;
        }

        // Last fallback: resolve user by stripe_customer_id
        if (!userId && customerId) {
          const { data: userByCustomer, error: findUserError } = await supabase
            .from('users')
            .select('id')
            .eq('stripe_customer_id', customerId)
            .single();

          if (findUserError) {
            console.error('[Webhook] Could not resolve user by stripe_customer_id:', findUserError);
          } else if (userByCustomer?.id) {
            userId = userByCustomer.id;
            console.log('[Webhook] Resolved userId by stripe_customer_id:', userId);
          }
        }

        if (!userId) {
          console.warn('[Webhook] invoice.paid without resolvable userId, skipping');
          break;
        }

        const updateData: Record<string, unknown> = { ...statusUpdate(productType, 'premium') };

        /*
         * ⚠️ A data de renovação também anda aqui, e antes não andava.
         *
         * Só `customer.subscription.created/updated` chamava o montador de
         * metadados, então a data de renovação envelhecia depois da PRIMEIRA
         * cobrança — e é justamente a data que o sócio olha para decidir quando
         * falar com a pessoa.
         *
         * Sai do período que a própria fatura DECLARA, e nunca de assumir que
         * todo plano é mensal. O futebol fica de fora sozinho, porque
         * `prefixosDoPlano` já o exclui: ele não tem colunas de prazo, e gravar
         * um prefixo inexistente derruba o UPDATE inteiro e tira o acesso de
         * quem pagou.
         *
         * NÃO grava a situação crua: a fatura não carrega o estado da
         * assinatura, e escrever "ativa" aqui seria adivinhar. O Stripe manda
         * `customer.subscription.updated` na renovação, e é lá que ela se
         * mantém.
         */
        const fimDoPeriodo = fimDoPeriodoDaFatura(invoice);
        if (fimDoPeriodo) {
          for (const prefixo of prefixosDoPlano(productType)) {
            updateData[`${prefixo}_period_end`] = fimDoPeriodo;
          }
        }

        console.log('[Webhook] Renovando acesso:', Object.keys(updateData).join(', '));
        console.log('[Webhook] Fim do periodo declarado pela fatura:', fimDoPeriodo ?? 'ausente');

        const { data, error } = await supabase
          .from('users')
          .update(updateData)
          .eq('id', userId);

        if (error) {
          console.error('[Webhook] Error renewing access on invoice.paid:', error);
        } else {
          console.log('[Webhook] ✅ Acesso renovado via invoice.paid para user:', userId);
          console.log('[Webhook] Updated data:', JSON.stringify(data));

          /*
           * O dinheiro do gateway entra no NOSSO registro.
           *
           * ⚠️ DEPOIS de o acesso ser renovado com sucesso, e dentro deste
           * ramo de propósito. A primeira versão gravava antes de checar o
           * `error` do update: se a renovação do acesso falhasse, o dinheiro
           * entrava no registro e o acesso não, e os dois logs saíam em linhas
           * separadas sem ninguém ligar uma à outra. Registro de dinheiro que
           * diz que está tudo certo enquanto a pessoa está sem o produto é o
           * pior dos dois erros.
           *
           * ⚠️ `upsert` por `stripe_invoice_id`, pelo mesmo motivo que a compra
           * de bolão acima usa upsert por sessão: o Stripe RETENTA eventos, e
           * sem isso duas entregas da mesma fatura virariam dois pagamentos e o
           * total da pessoa inflaria sozinho. O índice único que sustenta isso
           * nasce na migration 151.
           *
           * Recusa e erro de gravação daqui não derrubam o evento: o acesso já
           * está de pé, que é o que a pessoa pagou para ter. Deixar um problema
           * de contabilidade virar problema de acesso trocaria um erro
           * silencioso por um erro que o cliente sente.
           *
           * `criada_por` fica nulo: quem gravou foi o webhook, e não um sócio.
           * Inventar um autor seria mentir na auditoria.
           */
          /*
           * Fatura em outra moeda (peso colombiano) precisa do que o Stripe
           * CREDITOU em reais, que mora na transação de saldo da cobrança, e
           * não na fatura. Só busca quando precisa: fatura em real não paga
           * essa ida ao Stripe.
           */
          const creditado =
            (invoice.currency ?? 'brl').toLowerCase() === 'brl'
              ? null
              : await creditadoEmReais(invoice);
          const leitura = pagamentoDaFatura(invoice, userId, creditado);
          if (leitura.tipo === 'recusa') {
            console.warn('[Webhook] Fatura nao virou pagamento:', leitura.motivo);
          } else {
            const { error: erroDoPagamento } = await supabase
              .from('crm_pagamento')
              .upsert(leitura.pagamento, { onConflict: 'stripe_invoice_id' });

            if (erroDoPagamento) {
              console.error('[Webhook] Error recording crm_pagamento:', erroDoPagamento);
            } else {
              console.log(
                '[Webhook] 💰 Pagamento registrado:',
                leitura.pagamento.stripe_invoice_id,
                leitura.pagamento.competencia,
              );
            }
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        /*
         * A cobrança não passou — no fim do teste com cartão, ou numa
         * renovação (#579). O acesso já cai sozinho: o Stripe manda
         * `customer.subscription.updated` com `past_due`, e o ramo acima tira o
         * portão. Aqui só se ENFILEIRA o aviso; quem manda a DM é a função
         * `notify-cobranca`, dentro da janela de silêncio.
         *
         * Um aviso por FATURA: o Stripe retenta e manda este evento a cada
         * tentativa, e a chave primária da fila segura a repetição.
         */
        const invoice = event.data.object as Stripe.Invoice;
        const aviso = avisoDaFaturaRecusada(invoice);
        if (!aviso.aplica) {
          console.log('[Webhook] Fatura recusada sem aviso:', aviso.motivo);
          break;
        }

        const invoiceAny = invoice as any;
        let userId: string | undefined =
          invoiceAny?.subscription_details?.metadata?.userId ||
          invoiceAny?.parent?.subscription_details?.metadata?.userId ||
          invoice.metadata?.userId;
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
        if (!userId && customerId) {
          const { data: porCliente } = await supabase
            .from('users')
            .select('id')
            .eq('stripe_customer_id', customerId)
            .maybeSingle();
          userId = porCliente?.id;
        }
        if (!userId) {
          console.warn('[Webhook] Fatura recusada sem usuario resolvido:', invoice.id);
          break;
        }

        const { error: erroDaFila } = await supabase
          .from('aviso_de_cobranca')
          .upsert(
            {
              chave: aviso.chave,
              user_id: userId,
              tipo: 'falhou',
              contexto: { moeda: aviso.moeda, valor: aviso.valorEmUnidadeMenor },
            },
            { onConflict: 'chave', ignoreDuplicates: true },
          );
        if (erroDaFila) {
          // Não derruba o evento: o acesso já está certo pelo outro ramo, e
          // falhar aqui faria o Stripe retentar um evento que nada mais tem a
          // corrigir.
          console.error('[Webhook] Nao enfileirei o aviso de cobranca recusada:', erroDaFila);
        } else {
          console.log('[Webhook] Aviso de cobranca recusada na fila:', aviso.chave);
        }
        break;
      }
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error processing webhook:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});