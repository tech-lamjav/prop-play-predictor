import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@14.21.0";
import { precoDoCheckout, type PrecosEmPeso } from "../shared/preco-do-checkout.ts";
import { parametrosDoTeste, testeDoCheckout } from "../shared/teste-do-checkout.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

/**
 * Os preços em peso colombiano de cada plano, vindos do ambiente.
 *
 * Indexados pelo preço em real do MESMO plano, que é o que o front pede. O
 * código não conhece o valor de nenhum preço: trocar o preço em peso é trocar a
 * variável, sem deploy de código.
 */
function precosEmPeso(): PrecosEmPeso {
  const pares: [string | undefined, string | undefined][] = [
    [Deno.env.get('STRIPE_PRICE_ID_BETINHO'), Deno.env.get('STRIPE_PRICE_ID_BETINHO_COP')],
    [Deno.env.get('STRIPE_PRICE_ID_FUTEBOL'), Deno.env.get('STRIPE_PRICE_ID_FUTEBOL_COP')],
    [Deno.env.get('STRIPE_PRICE_ID_PLATFORM'), Deno.env.get('STRIPE_PRICE_ID_PLATFORM_COP')],
  ];
  const porPrecoEmReais: Record<string, string> = {};
  for (const [emReais, emPeso] of pares) {
    if (emReais && emPeso) porPrecoEmReais[emReais] = emPeso;
  }
  return {
    porPrecoEmReais,
    aliquotaIva: Deno.env.get('STRIPE_TAX_RATE_IVA_CO') || null,
  };
}

/**
 * Quantas assinaturas este cliente já teve no Stripe, em qualquer situação.
 *
 * Basta saber se existe UMA, então `limit: 1`. Nulo quando a consulta falha:
 * `testeDoCheckout` lê isso como "sem teste", porque na dúvida não se dá um
 * segundo teste.
 */
async function assinaturasAnteriores(customerId: string): Promise<number | null> {
  try {
    const lista = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 1 });
    return lista.data.length;
  } catch (erro) {
    console.error('Nao foi possivel ler as assinaturas anteriores do cliente:', erro);
    return null;
  }
}

/** A descrição do serviço na fatura em peso: o que faz dela uma Invoice válida. */
const DESCRICAO_DO_SERVICO_EM_ESPANHOL =
  'Suscripción mensual a software en línea de análisis estadístico de fútbol (Smart Betting)';

serve(async (req) => {
  // Tratar OPTIONS primeiro, antes de qualquer verificação
  if (req.method === 'OPTIONS') {
    console.log('OPTIONS request received');
    return new Response('ok', { headers: corsHeaders });
  }
  
  console.log('Non-OPTIONS request received:', req.method);

  try {
    // Debug: verificar todos os headers
    const allHeaders = Object.fromEntries(req.headers.entries());
    console.log('Request method:', req.method);
    console.log('Request URL:', req.url);
    console.log('All headers keys:', Object.keys(allHeaders));
    
    // Verificar autenticação - tentar múltiplas formas
    const authHeader = 
      req.headers.get('Authorization') || 
      req.headers.get('authorization') ||
      req.headers.get('x-authorization') ||
      allHeaders['authorization'] ||
      allHeaders['Authorization'];
    
    console.log('Authorization header found:', !!authHeader);
    if (authHeader) {
      console.log('Authorization header value (first 20 chars):', authHeader.substring(0, 20) + '...');
    }
    
    if (!authHeader) {
      console.error('Missing authorization header. All headers:', allHeaders);
      return new Response(
        JSON.stringify({ error: 'Missing authorization header', receivedHeaders: Object.keys(allHeaders) }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace('Bearer ', '');
    console.log('Token extracted, length:', token.length);
    
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized', details: authError?.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('User authenticated:', user.id, user.email);

    // Obter dados do body
    const body = await req.json();
    console.log('Request body:', body);
    const { priceId, productType, bolaoId, bolaoName, bolaoDescription } = body;

    if (!priceId) {
      console.error('Missing priceId in body');
      return new Response(
        JSON.stringify({ error: 'Missing priceId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize product type (backward compatibility for legacy values)
    const normalizedProductType = String(productType || 'betinho').trim().toLowerCase();
    const referer = req.headers.get('referer') || '';
    const analyticsPriceIds = [
      Deno.env.get('STRIPE_PRICE_ID_PLATFORM'),
      Deno.env.get('STRIPE_PRICE_ID_ANALYTICS'),
    ].filter(Boolean) as string[];

    const futebolPriceId = Deno.env.get('STRIPE_PRICE_ID_FUTEBOL');

    let finalProductType: 'analytics' | 'betinho' | 'bolao_premium' | 'futebol';
    if (normalizedProductType === 'bolao_premium') {
      finalProductType = 'bolao_premium';
    } else if (normalizedProductType === 'futebol') {
      finalProductType = 'futebol';
    } else if (futebolPriceId && priceId === futebolPriceId) {
      // Rede de segurança: se o front esquecer o productType, o preço decide.
      // Sem isso o futebol cairia no `else` final e viraria assinatura do
      // Betinho — o usuário pagaria o futebol e destravaria o produto errado.
      finalProductType = 'futebol';
    } else if (normalizedProductType === 'analytics' || normalizedProductType === 'platform') {
      finalProductType = 'analytics';
    } else if (analyticsPriceIds.includes(priceId)) {
      finalProductType = 'analytics';
    } else if (referer.includes('/paywall-platform')) {
      finalProductType = 'analytics';
    } else {
      finalProductType = 'betinho';
    }

    console.log('Price ID received:', priceId);
    console.log('Product Type received:', normalizedProductType);
    console.log('Referer:', referer || 'n/a');
    console.log('Product Type resolved:', finalProductType);
    if (bolaoId) console.log('Bolao ID:', bolaoId);

    // Use SITE_URL for frontend redirects, fallback to SUPABASE_URL for local dev
    const SITE_URL = Deno.env.get('SITE_URL') || Deno.env.get('APP_BASE_URL') || 'http://localhost:8080';
    console.log('Using SITE_URL:', SITE_URL);

    // Criar ou buscar customer no Stripe (necessário para Accounts V2)
    let customerId: string;
    
    // 1. Verificar se já existe um customer_id salvo no nosso banco
    const { data: userData } = await supabase
      .from('users')
      .select('stripe_customer_id, futebol_trial_started_at, stripe_subscription_status')
      .eq('id', user.id)
      .single();

    if (userData?.stripe_customer_id) {
      // Usar customer existente do nosso banco
      customerId = userData.stripe_customer_id;
      console.log('Using existing customer from database:', customerId);
    } else if (user.email) {
      // 2. Buscar no Stripe se já existe um customer com este email
      console.log('Searching for existing Stripe customer by email:', user.email);
      const existingCustomers = await stripe.customers.list({
        email: user.email,
        limit: 1,
      });

      if (existingCustomers.data.length > 0) {
        // Usar customer existente do Stripe
        customerId = existingCustomers.data[0].id;
        console.log('Found existing Stripe customer:', customerId);
        
        // Atualizar metadata do customer existente com o userId
        await stripe.customers.update(customerId, {
          metadata: {
            userId: user.id,
          },
        });
      } else {
        // 3. Criar novo customer no Stripe (não existe em lugar nenhum)
        console.log('Creating new Stripe customer for email:', user.email);
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            userId: user.id,
          },
        });
        customerId = customer.id;
        console.log('Created new Stripe customer:', customerId);
      }

      // Salvar customer_id no nosso banco de dados
      const { error: updateError } = await supabase
        .from('users')
        .update({ stripe_customer_id: customerId })
        .eq('id', user.id);
      
      if (updateError) {
        console.error('Error saving stripe_customer_id to database:', updateError);
      } else {
        console.log('Saved stripe_customer_id to database');
      }
    } else {
      // Usuário sem email - criar customer sem email
      console.log('Creating new Stripe customer without email');
      const customer = await stripe.customers.create({
        metadata: {
          userId: user.id,
        },
      });
      customerId = customer.id;
      
      // Salvar customer_id no banco de dados
      await supabase
        .from('users')
        .update({ stripe_customer_id: customerId })
        .eq('id', user.id);
    }

    console.log('Creating Stripe checkout session with customer:', customerId);

    // Redirect URLs depend on product type
    let successUrl: string;
    let cancelUrl: string;

    if (finalProductType === 'bolao_premium' && bolaoId) {
      successUrl = `${SITE_URL}/bolao/${bolaoId}?success=true&session_id={CHECKOUT_SESSION_ID}`;
      cancelUrl = `${SITE_URL}/bolao/${bolaoId}?canceled=true`;
    } else {
      const paywallPath =
        finalProductType === 'futebol'
          ? '/futebol/assinar'
          : finalProductType === 'analytics'
            ? '/paywall-platform'
            : '/paywall';
      successUrl = `${SITE_URL}${paywallPath}?success=true&session_id={CHECKOUT_SESSION_ID}`;
      cancelUrl = `${SITE_URL}${paywallPath}?canceled=true`;
    }

    console.log('Success URL:', successUrl);
    console.log('Cancel URL:', cancelUrl);

    // bolao_premium = one-time payment; others = subscription
    const isBolao = finalProductType === 'bolao_premium';

    const sessionMetadata: Record<string, string> = {
      userId: user.id,
      userEmail: user.email || '',
      productType: finalProductType,
    };
    if (bolaoId) sessionMetadata.bolaoId = bolaoId;
    if (bolaoName) sessionMetadata.bolaoName = String(bolaoName).slice(0, 200);
    if (bolaoDescription) sessionMetadata.bolaoDescription = String(bolaoDescription).slice(0, 400);

    /*
     * Conta colombiana é cobrada em peso, com o IVA de 19% dentro do preço.
     * O país é o declarado no cadastro (metadado da conta), e não o do IP.
     * Recusa em vez de cobrar em real: venda colombiana em real seria venda
     * sem IVA recolhido.
     */
    const escolha = precoDoCheckout(priceId, user.user_metadata?.country, precosEmPeso());
    if (escolha.tipo === 'recusa') {
      console.error('Checkout recusado:', escolha.motivo);
      return new Response(
        JSON.stringify({ error: 'Plano indisponivel para o seu pais', motivo: escolha.motivo }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    console.log('Moeda do checkout:', escolha.moeda, 'preco:', escolha.priceId);

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [
        escolha.aliquotaIva
          ? { price: escolha.priceId, quantity: 1, tax_rates: [escolha.aliquotaIva] }
          : { price: escolha.priceId, quantity: 1 },
      ],
      mode: isBolao ? 'payment' : 'subscription',
      allow_promotion_codes: true,
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: sessionMetadata,
    };

    if (!isBolao) {
      sessionParams.subscription_data = {
        metadata: {
          userId: user.id,
          productType: finalProductType,
        },
      };

      /*
       * O teste grátis de 3 dias com cartão (#573). Quem decide se esta pessoa
       * ainda tem direito é `testeDoCheckout`; aqui só se busca o histórico.
       *
       * O cartão é exigido SEMPRE, com ou sem teste: é o que faz a cobrança do
       * fim do teste acontecer sozinha.
       */
      sessionParams.payment_method_collection = 'always';
      const decisao = testeDoCheckout({
        ehAssinatura: true,
        testeAntigoComecouEm: userData?.futebol_trial_started_at ?? null,
        situacaoDeAssinaturaGravada: userData?.stripe_subscription_status ?? null,
        assinaturasAnterioresNoStripe: await assinaturasAnteriores(customerId),
      });
      const teste = parametrosDoTeste(decisao);
      if (teste) Object.assign(sessionParams.subscription_data, teste);
      console.log(
        'Teste gratis:',
        decisao.tipo === 'com_teste' ? `${decisao.dias} dias` : `nao (${decisao.motivo})`,
      );
    }

    /*
     * Em peso, a fatura precisa valer como Invoice de exportação: nome, endereço
     * com país e descrição do serviço. `customer_update` grava o que a pessoa
     * digitar no cliente do Stripe, que é de onde a fatura lê.
     */
    if (escolha.exigirEndereco) {
      sessionParams.billing_address_collection = 'required';
      sessionParams.customer_update = { address: 'auto', name: 'auto' };
      if (sessionParams.subscription_data) {
        sessionParams.subscription_data.description = DESCRICAO_DO_SERVICO_EM_ESPANHOL;
      }
    }

    // Criar sessão de checkout
    const session = await stripe.checkout.sessions.create(sessionParams);

    console.log('Stripe checkout session created:', session.id);
    console.log('Checkout URL:', session.url);

    return new Response(
      JSON.stringify({ sessionId: session.id, url: session.url }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error creating checkout session:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});