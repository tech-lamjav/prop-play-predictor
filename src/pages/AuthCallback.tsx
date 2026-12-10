import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePostHog } from "@posthog/react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { OAUTH_COUNTRY_KEY, OAUTH_REDIRECT_KEY, OAUTH_REFERRAL_KEY, OAUTH_TERMS_KEY } from "@/lib/oauth-state";
import { garantirPaisDaConta } from "@/lib/pais-da-conta";
import { VERSAO_DOS_TERMOS, gravarAceite, precisaAceitar } from "@/lib/aceite-dos-termos";
import { ehContaNova } from "@/lib/conta-nova";

/**
 * Destino pós-OAuth. Prioridade:
 * 1. Destino guardado em sessionStorage antes do redirect (state.from do
 *    ProtectedRoute — ex: link de convite de bolão). Mesma validação de
 *    open redirect do getRedirectTarget em Auth.tsx.
 * 2. Usuário novo → onboarding (mesmo fallback do signup por email).
 * 3. Usuário existente → mesma régua do login por e-mail (resolveHomePath):
 *    conectou o Telegram → /inicio, senão → /onboarding.
 */
function resolveTarget(stored: string | null, isNewUser: boolean, onboarded: boolean): string {
  if (stored && stored.startsWith("/") && !stored.startsWith("//")) {
    return stored;
  }
  if (isNewUser) return "/onboarding?src=signup";
  return onboarded ? "/inicio" : "/onboarding";
}

/** Espera o supabase-js processar os tokens do hash da URL e emitir sessão. */
function waitForUser(
  supabase: ReturnType<typeof createClient>,
  timeoutMs = 8000
): Promise<User | null> {
  return new Promise((resolve) => {
    let subscription: { unsubscribe: () => void } | null = null;
    const timeout = setTimeout(() => {
      subscription?.unsubscribe();
      resolve(null);
    }, timeoutMs);

    ({ data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        clearTimeout(timeout);
        subscription?.unsubscribe();
        resolve(session.user);
      }
    }));

    // Sessão pode já estar pronta antes do listener montar
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        clearTimeout(timeout);
        subscription?.unsubscribe();
        resolve(session.user);
      }
    });
  });
}

const AuthCallback = () => {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const posthog = usePostHog();
  // StrictMode monta o componente 2x em dev; sem o guard o fluxo roda em
  // dobro (insert duplicado na users, capture duplicado no PostHog).
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const supabase = createClient();

    const run = async () => {
      // A marca da caixa de aceite (#604) é lida e apagada antes de tudo: com
      // sucesso ou com erro, ela não pode sobrar para uma próxima entrada.
      const aceitouNaCaixa = sessionStorage.getItem(OAUTH_TERMS_KEY) === "1";
      sessionStorage.removeItem(OAUTH_TERMS_KEY);

      // Provider pode voltar com erro no hash/query (usuário cancelou, etc.)
      const params = new URLSearchParams(
        window.location.hash.replace(/^#/, "") || window.location.search
      );
      const providerError = params.get("error_description") || params.get("error");
      if (providerError) {
        toast({ title: t('avisos.erroNoLogin'), description: providerError, variant: "destructive" });
        navigate("/auth", { replace: true });
        return;
      }

      const user = await waitForUser(supabase);
      if (!user) {
        toast({
          title: t('avisos.erroNoLogin'),
          description: t('avisos.googleFalhou'),
          variant: "destructive",
        });
        navigate("/auth", { replace: true });
        return;
      }

      const storedTarget = sessionStorage.getItem(OAUTH_REDIRECT_KEY);
      const referralCode = sessionStorage.getItem(OAUTH_REFERRAL_KEY);
      sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
      sessionStorage.removeItem(OAUTH_REFERRAL_KEY);
      const paisEscolhido = sessionStorage.getItem(OAUTH_COUNTRY_KEY);
      sessionStorage.removeItem(OAUTH_COUNTRY_KEY);

      // O Google não devolve país, e sem ele o checkout cobra em real mesmo de
      // quem a tela mostrou o preço em peso (#591). Nunca sobrescreve.
      await garantirPaisDaConta(supabase, paisEscolhido);

      // Quem marcou a caixa na aba Criar conta já aceitou: grava aqui. Nunca
      // sobrescreve um aceite anterior e nunca derruba o login (#606).
      if (aceitouNaCaixa) await gravarAceite(supabase);

      // Signup por email escreve nome e indicação na `users` (Auth.tsx); no
      // OAuth fazemos o equivalente aqui na primeira entrada.
      const { data: existing } = await supabase
        .from("users")
        .select("id, telegram_chat_id")
        .eq("id", user.id)
        .maybeSingle();

      // NÃO é "não tem linha na users": desde a 164 a linha nasce por gatilho
      // junto com a conta, e esse sinal dizia "conta antiga" para todo
      // cadastro com Google (#608). Quem decide é o primeiro login da conta.
      const isNewUser = ehContaNova(user);
      const displayName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        null;

      if (isNewUser) {
        //  pelo mesmo motivo do Auth.tsx: o gatilho da 164 já criou a
        // linha com id e email quando a conta nasceu.
        const { error: userError } = await supabase.from("users").upsert(
          {
            id: user.id,
            email: user.email!,
            name: displayName,
            referred_by: referralCode,
          },
          { onConflict: "id" },
        );

        if (userError) {
          console.error("Error creating user record:", userError);
        } else if (referralCode) {
          try {
            const { data: referrerData, error: referrerError } = await supabase
              .from("users")
              .select("id")
              .eq("referral_code", referralCode)
              .single();

            if (!referrerError && referrerData && referrerData.id !== user.id) {
              await supabase.from("referrals").insert({
                referrer_id: referrerData.id,
                referred_id: user.id,
                referral_code: referralCode,
              });
            }
          } catch (err) {
            console.error("Error creating referral record:", err);
          }
        }

        if (typeof window !== "undefined" && (window as any).fbq) {
          (window as any).fbq("track", "CompleteRegistration");
        }
      }

      if (posthog) {
        posthog.identify(user.id, {
          email: user.email,
          name: displayName,
          ...(isNewUser && referralCode ? { referred_by_code: referralCode } : {}),
        });
        posthog.capture(isNewUser ? "signed_up" : "signed_in", {
          email: user.email,
          method: "google",
          ...(isNewUser && referralCode ? { referred_by_code: referralCode } : {}),
          ...(isNewUser && aceitouNaCaixa ? { terms_version: VERSAO_DOS_TERMOS } : {}),
        });
      }

      const destino = resolveTarget(storedTarget, isNewUser, !!existing?.telegram_chat_id);

      // Conta nova sem aceite gravado — quem usou o Google da aba Entrar sem
      // ter conta — passa pela tela de aceite antes do destino (#607). Lê a
      // conta de novo: o `user` acima é de antes de gravar país e aceite.
      const { data: atual } = await supabase.auth.getUser();
      if (precisaAceitar(atual?.user ?? user)) {
        const url = new URL(destino, window.location.origin);
        navigate("/auth/aceite", {
          replace: true,
          state: { from: { pathname: url.pathname, search: url.search } },
        });
        return;
      }

      toast({ title: isNewUser ? t('avisos.contaCriada') : t('avisos.bemVindo') });
      navigate(destino, { replace: true });
    };

    run();
  }, [navigate, posthog]);

  return (
    <div className="theme-bolao min-h-screen bg-canvas flex flex-col items-center justify-center gap-4">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-forest" />
      <p className="text-[14px] text-ink-2">{t('google.entrando')}</p>
    </div>
  );
};

export default AuthCallback;
