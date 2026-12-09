import { createClient } from '../integrations/supabase/client';
import { garantirPaisDaConta } from '@/lib/pais-da-conta';

export interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

export class StripeService {
  private static instance: StripeService;
  private supabase = createClient();

  public static getInstance(): StripeService {
    if (!StripeService.instance) {
      StripeService.instance = new StripeService();
    }
    return StripeService.instance;
  }

  async createCheckoutSession(priceId: string, productType: string = 'betinho'): Promise<CheckoutSessionResponse> {
    // Garantir que temos uma sessão ativa
    const { data: { session }, error: sessionError } = await this.supabase.auth.getSession();
    
    if (!session || sessionError) {
      console.error('No active session found:', sessionError);
      throw new Error('User not authenticated. Please log in first.');
    }

    // Obter a URL e key do Supabase das variáveis de ambiente
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "http://127.0.0.1:54321";
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

    console.log('Session found, calling stripe-create-checkout with token');
    console.log('Supabase URL:', supabaseUrl);
    console.log('Product Type:', productType);
    console.log('Price ID:', priceId);

    if (!priceId) {
      throw new Error('Price ID is required but was not provided.');
    }

    // Conta sem país (criada pelo Google antes do #591): grava o palpite do
    // fuso, o mesmo que a tela usou para mostrar a moeda. O checkout lê o país
    // no servidor, na hora, então já vale para esta compra.
    await garantirPaisDaConta(this.supabase);

    // Usar fetch diretamente para garantir que o token seja enviado
    const requestBody = { priceId, productType };
    console.log('Request body being sent:', requestBody);
    
    const response = await fetch(`${supabaseUrl}/functions/v1/stripe-create-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
        'apikey': supabaseKey,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      console.error('Error from stripe-create-checkout:', errorData);
      throw new Error(errorData.error || `Failed to create checkout session: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data || !data.sessionId || !data.url) {
      console.error('Invalid response data:', data);
      throw new Error('Invalid response from checkout session creation');
    }

    return {
      sessionId: data.sessionId,
      url: data.url,
    };
  }

  async redirectToCheckout(checkoutUrl: string): Promise<void> {
    window.location.href = checkoutUrl;
  }

  async verifySession(sessionId: string): Promise<{ verified: boolean; status: string }> {
    const { data: { session }, error: sessionError } = await this.supabase.auth.getSession();

    if (!session || sessionError) {
      throw new Error('User not authenticated. Please log in first.');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

    const response = await fetch(`${supabaseUrl}/functions/v1/stripe-verify-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: supabaseKey,
      },
      body: JSON.stringify({ sessionId }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || `Failed to verify session: ${response.statusText}`);
    }

    return response.json();
  }

  /** Com `cancelamento`, o portal abre direto na confirmação do cancelamento. */
  async createCustomerPortalSession(modo?: 'cancelamento'): Promise<string> {
    const { data: { session }, error: sessionError } = await this.supabase.auth.getSession();

    if (!session || sessionError) {
      throw new Error('User not authenticated. Please log in first.');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

    const response = await fetch(`${supabaseUrl}/functions/v1/stripe-customer-portal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: supabaseKey,
      },
      body: JSON.stringify({ modo }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || `Failed to create portal session: ${response.statusText}`);
    }

    const data = await response.json();
    if (!data?.url) {
      throw new Error('Invalid response from portal session creation');
    }

    return data.url;
  }
}

export const stripeService = StripeService.getInstance();
