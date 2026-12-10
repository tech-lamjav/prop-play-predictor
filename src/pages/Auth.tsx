import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePostHog } from "@posthog/react";
import { createClient } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Users, Sparkles, Check, BarChart3, Send, ShieldCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { OAUTH_COUNTRY_KEY, OAUTH_REDIRECT_KEY, OAUTH_REFERRAL_KEY } from "@/lib/oauth-state";
import { getRedirectTarget, resolveHomePath } from "@/lib/post-login";
import { CampoDeSenha } from "@/components/CampoDeSenha";
import { DDIS, ddiDoPais, paisPorCodigo } from "@/config/paises";
import { paisDoFuso } from "@/config/pais-do-fuso";
import { SeletorDePais } from "@/components/SeletorDePais";
import { BandeiraDoPais } from "@/components/BandeiraDoPais";
import { SeletorDeIdiomaCompacto } from '@/components/SeletorDeIdioma';
import { useCaminhoNoIdioma } from "@/i18n/use-caminho-no-idioma";
import { CaixaDeAceite } from "@/components/CaixaDeAceite";
import { VERSAO_DOS_TERMOS, dadosDoAceite } from "@/lib/aceite-dos-termos";

// lucide não tem ícones de marca; SVG oficial multicolor do Google inline.
const GoogleIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const posthog = usePostHog();
  const { t } = useTranslation(['auth', 'comum']);
  const noIdioma = useCaminhoNoIdioma();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [referralCode, setReferralCode] = useState("");
  /**
   * O país de quem está criando a conta.
   *
   * Ele SUGERE o código de discagem, e não o impõe: gente mora num país e tem
   * telefone de outro — brasileiro em Lima costuma manter o número de casa.
   * Por isso os dois estados são separados.
   *
   * O valor inicial é um PALPITE pelo fuso do navegador, não o Brasil fixo: o
   * lançamento é no Peru, na Argentina, no México e no Chile, e o campo é
   * obrigatório — abrir sempre no Brasil cobrava um clique de cada pessoa que o
   * lançamento quer alcançar. Por que o fuso e não a lógica de IP que já está
   * em produção: ver `pais-do-fuso.ts`.
   */
  // Quem chega de uma LP de anúncio traz o país do mercado dela (#598): o
  // anúncio da Colômbia abre com a Colômbia marcada, mesmo num navegador com
  // outro fuso. Continua sendo só sugestão, a pessoa pode trocar.
  // Inicializador preguiçoso: lê uma vez, na montagem, e não a cada repintura.
  const [paisInicial] = useState(() => {
    const sugerido = (location.state as { pais?: unknown } | null)?.pais;
    return typeof sugerido === "string" && paisPorCodigo(sugerido) ? sugerido : paisDoFuso();
  });
  const [pais, setPais] = useState(paisInicial);
  const [phoneCountryCode, setPhoneCountryCode] = useState(() => ddiDoPais(paisInicial));
  const [phoneNumber, setPhoneNumber] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  // O aceite dos termos (#604): a caixa do cadastro por e-mail. Desmarcada
  // por padrão, e sem ela o cadastro não sai.
  const [aceitouTermos, setAceitouTermos] = useState(false);

  const supabase = createClient();

  // Detecta se o usuario chegou aqui por um link de convite de bolao
  // (ProtectedRoute redireciona /bolao/entrar/:code -> /auth com state.from
  // setado). Quando vier dali, mostramos copy contextualizada e defaultamos
  // pra aba "Cadastrar" (cara provavelmente eh novo).
  const fromBolaoInvite = (
    location.state as { from?: { pathname?: string } } | null
  )?.from?.pathname?.startsWith('/bolao/entrar/') ?? false;
  // Quem chega de um CTA de teste grátis (LP de anúncio, "/" ou
  // /futebol/comecar) volta para o checkout do teste e, quase sempre, ainda não
  // tem conta: abrir em "Entrar" obrigava a achar a outra aba (#602).
  const fromTesteGratis = (
    location.state as { from?: { pathname?: string } } | null
  )?.from?.pathname === "/futebol/assinar";
  const [aba, setAba] = useState(fromBolaoInvite || fromTesteGratis ? "signup" : "signin");

  // Branding do Auth: default = nível empresa (Smart Betting cobre análise + gestão + comunidade).
  // Quem chega por convite de bolão (fromBolaoInvite) mantém a copy contextual do Bolão.
  // Cada item carrega a CHAVE do catálogo, e não o texto: chave é identidade
  // estável (serve de `key` do React sem remontar a lista quando o idioma
  // muda) e o texto passa a ser consequência do idioma ativo, não da lista.
  const heroFeatures = fromBolaoInvite
    ? [
        { icon: Users, chave: 'hero.bolao.itens.convite' },
        { icon: Sparkles, chave: 'hero.bolao.itens.quickPick' },
        { icon: Trophy, chave: 'hero.bolao.itens.ranking' },
      ]
    : [
        { icon: BarChart3, chave: 'hero.padrao.itens.edge' },
        { icon: Send, chave: 'hero.padrao.itens.betinho' },
        { icon: ShieldCheck, chave: 'hero.padrao.itens.semTipster' },
      ];

  // Detect referral code from URL parameter
  useEffect(() => {
    const refParam = searchParams.get('ref');
    if (refParam) {
      setReferralCode(refParam.toUpperCase());
    }
  }, [searchParams]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        toast({ title: t('avisos.erro'), description: error.message, variant: "destructive" });
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();

      if (user && posthog) {
        posthog.identify(user.id, {
          email: user.email,
          name: user.user_metadata?.name || user.email?.split('@')[0],
        });
        posthog.capture('signed_in', { email: user.email, method: 'email' });
      }

      toast({ title: t('avisos.bemVindo') });
      // state.from explícito vence (ex: barrado numa rota protegida → volta pra ela);
      // senão, resolveHomePath decide: conectou o Telegram → /inicio, senão → /onboarding.
      const fallback = user ? await resolveHomePath(supabase, user.id) : '/inicio';
      navigate(getRedirectTarget(location.state, fallback));
    } catch (error) {
      toast({ title: t('avisos.erro'), description: t('avisos.inesperado'), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  /**
   * Login/signup com Google via Supabase OAuth. O browser sai pro Google e
   * volta em /auth/callback (AuthCallback.tsx), que cria a linha na `users`
   * se for primeira entrada e resolve o redirect. Como location.state e o
   * estado React se perdem no redirect, destino e código de indicação vão
   * via sessionStorage (chaves em @/lib/oauth-state).
   */
  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      if (from?.pathname && from.pathname.startsWith("/") && !from.pathname.startsWith("//")) {
        sessionStorage.setItem(OAUTH_REDIRECT_KEY, from.pathname + (from.search || ""));
      } else {
        sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
      }
      const normalizedReferralCode = referralCode.trim() ? referralCode.toUpperCase().trim() : null;
      if (normalizedReferralCode) {
        sessionStorage.setItem(OAUTH_REFERRAL_KEY, normalizedReferralCode);
      } else {
        sessionStorage.removeItem(OAUTH_REFERRAL_KEY);
      }
      // O país escolhido (ou o palpite do fuso) atravessa o redirect: na volta,
      // o AuthCallback grava na conta se ela ainda não tiver país (#591).
      sessionStorage.setItem(OAUTH_COUNTRY_KEY, pais);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        toast({ title: t('avisos.erro'), description: error.message, variant: "destructive" });
        setGoogleLoading(false);
      }
      // Em sucesso o browser navega pro Google — não resetamos o loading.
    } catch (error) {
      toast({ title: t('avisos.erro'), description: t('avisos.inesperado'), variant: "destructive" });
      setGoogleLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    // O botão já fica desativado sem o aceite; isto cobre o Enter num campo.
    if (!aceitouTermos) return;

    if (password !== confirmPassword) {
      toast({ title: t('avisos.erro'), description: t('avisos.senhasDiferentes'), variant: "destructive" });
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length < 8) {
      toast({ title: t('avisos.erro'), description: t('avisos.telefoneInvalido'), variant: "destructive" });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        // O país vai para os metadados da conta, e não para uma coluna: a
        // tabela `users` não tem `country`, e criar uma é migration — que
        // nesta casa aplica sozinha no merge e tem regra própria. Quando a
        // coluna existir, é daqui que o valor sai.
        // O aceite dos termos vai junto, pelo mesmo motivo (#604).
        options: { data: { country: pais, ...dadosDoAceite() } },
      });

      if (error) {
        toast({ title: t('avisos.erro'), description: error.message, variant: "destructive" });
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const normalizedReferralCode = referralCode.trim() ? referralCode.toUpperCase().trim() : null;
        const whatsappNumber = phoneCountryCode.replace(/\D/g, '') + cleanPhone;
        const userData: any = {
          id: user.id,
          email: user.email!,
          name,
          referred_by: normalizedReferralCode,
          whatsapp_number: whatsappNumber,
        };

        // , e não : desde a migration 164 um gatilho cria a
        // linha assim que a conta nasce, então quando chegamos aqui ela já
        // existe e um insert falharia com chave duplicada. O gatilho grava só
        // id e email; quem escreve nome, WhatsApp e indicação é este passo.
        const { error: userError } = await supabase
          .from('users')
          .upsert(userData, { onConflict: 'id' });

        if (userError) {
          console.error('Error creating user record:', userError);
          toast({ title: t('avisos.erro'), description: t('avisos.falhaRegistro'), variant: "destructive" });
        } else if (normalizedReferralCode) {
          try {
            const { data: referrerData, error: referrerError } = await supabase
              .from('users')
              .select('id')
              .eq('referral_code', normalizedReferralCode)
              .single();

            if (!referrerError && referrerData && referrerData.id !== user.id) {
              await supabase.from('referrals').insert({
                referrer_id: referrerData.id,
                referred_id: user.id,
                referral_code: normalizedReferralCode,
              });
            }
          } catch (err) {
            console.error('Error creating referral record:', err);
          }
        }

        if (posthog) {
          const referralProperties = normalizedReferralCode
            ? { referred_by_code: normalizedReferralCode }
            : {};
          posthog.identify(user.id, {
            email: user.email,
            name: name || user.email?.split('@')[0],
            ...referralProperties,
          });
          posthog.capture('signed_up', {
            email: user.email,
            name,
            method: 'email',
            terms_version: VERSAO_DOS_TERMOS,
            ...referralProperties,
          });
        }

        if (typeof window !== 'undefined' && (window as any).fbq) {
          (window as any).fbq('track', 'CompleteRegistration');
        }
      }

      toast({ title: t('avisos.contaCriada'), description: t('avisos.contaCriadaDescricao') });
      // state.from explícito continua vencendo (ex: vindo da LP do bolão), mas o
      // fallback do CADASTRO é o onboarding do Betinho (decisão D1, 2026-07-08 —
      // docs/onboarding-betinho-redesign.md): o antigo /bolao expira com a Copa.
      navigate(getRedirectTarget(location.state, '/onboarding?src=signup'));
    } catch (error) {
      toast({ title: t('avisos.erro'), description: t('avisos.inesperado'), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    // theme-bolao no root pra ativar CSS vars (--canvas, --forest, --ink, etc.)
    // mesmo fora do BolaoLayout (Auth tem rota /auth, não /bolao/*).
    <div className="theme-bolao min-h-screen bg-canvas flex flex-col">
      {/* Faixa 1 do header novo (forest, 60px, gutter 24px), mas sem a
          navegação de produto nem a tab bar: /auth é tela de conversão, e um
          menu ali só dá rota de fuga. A logo é a reversa original — em fundo
          forest não precisa do filtro `invert hue-rotate-180` que a versão
          branca desta barra exigia. */}
      <header className="bg-forest">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[52px] md:h-[60px] flex items-center justify-between">
          <a href={noIdioma("/")} aria-label={t('cabecalho.home')} className="flex items-center hover:opacity-80 transition-opacity">
            <img src="/logo.png" alt="Smartbetting" className="h-5 md:h-[26px] w-auto" />
          </a>
          {/* O seletor volta ao lugar de onde o #534 tirou o botão antigo — que
              não traduzia nada, mas ficava justamente aqui. Esta é a tela onde
              alguém de fora cria conta, então ela precisa falar a língua dele
              antes de pedir os dados. */}
          <SeletorDeIdiomaCompacto tom="escuro" />
        </div>
      </header>

      {/* Conteúdo principal: split em md+ (hero left + form right), single column mobile */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] max-w-screen-xl mx-auto w-full">
        {/* ─── Hero (esquerda no desktop, esconde no mobile pra economizar scroll) ─── */}
        <aside className="hidden lg:flex bg-forest text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden">
          {/* decorações atmosféricas */}
          <div className="absolute -right-32 -top-32 w-96 h-96 rounded-full bg-amber/10 pointer-events-none" aria-hidden />
          <div className="absolute -left-20 bottom-20 w-72 h-72 rounded-full bg-amber/5 pointer-events-none" aria-hidden />

          <div className="relative z-10">
            <div className="text-[12px] uppercase tracking-[0.18em] font-semibold opacity-70 mb-3">
              {fromBolaoInvite ? t('hero.bolao.etiqueta') : 'Smart Betting'}
            </div>
            {fromBolaoInvite ? (
              <h1 className="font-display text-[42px] xl:text-[52px] leading-[1.05] font-extrabold mb-5 tracking-tight">
                {t('hero.bolao.titulo1')}<br />
                {t('hero.bolao.titulo2')}<br />
                <span className="text-amber">{t('hero.bolao.titulo3')}</span>
              </h1>
            ) : (
              <h1 className="font-display text-[42px] xl:text-[52px] leading-[1.05] font-extrabold mb-5 tracking-tight">
                {t('hero.padrao.titulo1')}<br />
                <span className="text-amber">{t('hero.padrao.titulo2')}</span>
              </h1>
            )}
            <p className="text-[15px] opacity-80 leading-relaxed max-w-[420px]">
              {fromBolaoInvite ? t('hero.bolao.chamada') : t('hero.padrao.chamada')}
            </p>
          </div>

          <div className="relative z-10 space-y-3 max-w-[420px]">
            {heroFeatures.map(({ icon: Icon, chave }) => (
              <div key={chave} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-rebrand-sm bg-amber/15 grid place-items-center text-amber shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-display text-[15px] font-bold">{t(chave + '.titulo')}</p>
                  <p className="text-[13px] opacity-70">{t(chave + '.descricao')}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative z-10 text-[11px] opacity-50 mt-8">
            {t('hero.selos')}
          </div>
        </aside>

        {/* ─── Form (direita no desktop, ocupa toda largura no mobile) ─── */}
        <main className="flex items-center justify-center p-4 sm:p-8 lg:p-12">
          <div className="w-full max-w-md">
            {/* Brand mobile-only (no desktop o hero à esquerda já tem isso) */}
            <div className="lg:hidden mb-6 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-rebrand-md bg-forest/10 text-forest mb-3">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="font-display text-[24px] font-extrabold text-ink leading-tight">
                {fromBolaoInvite ? t('marcaMobile.bolaoTitulo') : 'Smart Betting'}
              </h2>
              <p className="text-[13px] text-ink-2 mt-1">
                {fromBolaoInvite ? t('marcaMobile.bolaoSubtitulo') : t('marcaMobile.subtitulo')}
              </p>
            </div>

            {/* Banner quando o usuario veio de um invite de bolao */}
            {fromBolaoInvite && (
              <div className="rounded-rebrand-md border border-amber/40 bg-amber/10 p-4 mb-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-rebrand-sm bg-amber/20 grid place-items-center text-amber-2 shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-ink leading-tight">
                      {t('convite.titulo')}
                    </p>
                    <p className="text-[12px] text-ink-2 mt-1 leading-snug">
                      {t('convite.descricao')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <Tabs value={aba} onValueChange={setAba} className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-canvas-2 p-1 rounded-rebrand-md mb-5">
                <TabsTrigger
                  value="signin"
                  className="rounded-rebrand-sm data-[state=active]:bg-white data-[state=active]:text-forest data-[state=active]:shadow-sm font-semibold text-ink-2 text-[13px]"
                >
                  {t('comum:acoes.entrar')}
                </TabsTrigger>
                <TabsTrigger
                  value="signup"
                  className="rounded-rebrand-sm data-[state=active]:bg-white data-[state=active]:text-forest data-[state=active]:shadow-sm font-semibold text-ink-2 text-[13px]"
                >
                  {t('abas.criarConta')}
                </TabsTrigger>
              </TabsList>

              {/* ─── SignIn ─── */}
              <TabsContent value="signin" className="mt-0">
                <div className="bg-white border border-line rounded-rebrand-xl p-6 sm:p-7 shadow-sm">
                  <h3 className="font-display text-[20px] font-extrabold text-ink mb-1">
                    {t('comum:acoes.entrar')}
                  </h3>
                  <p className="text-[13px] text-ink-2 mb-5">
                    {t('entrar.chamada')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={googleLoading}
                    onClick={handleGoogleSignIn}
                    className="w-full rounded-rebrand-md h-11 bg-white border-line text-ink hover:bg-canvas hover:text-ink gap-2 font-semibold"
                  >
                    <GoogleIcon />
                    {googleLoading ? t('google.carregando') : t('google.acao')}
                  </Button>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-line" />
                    <span className="text-[11px] uppercase tracking-wide text-ink-3">{t('ou')}</span>
                    <div className="h-px flex-1 bg-line" />
                  </div>
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="email" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.email')}
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                        placeholder={t('campos.emailExemplo')}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="password" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.senha')}
                      </Label>
                      <CampoDeSenha
                        id="password"
                        value={password}
                        onChange={setPassword}
                        required
                        autoComplete="current-password"
                        className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="forest"
                      size="lg"
                      disabled={loading}
                      className="w-full rounded-rebrand-md h-11"
                    >
                      {loading ? t('entrar.carregando') : t('comum:acoes.entrar')}
                    </Button>
                  </form>
                </div>
              </TabsContent>

              {/* ─── SignUp ─── */}
              <TabsContent value="signup" className="mt-0">
                <div className="bg-white border border-line rounded-rebrand-xl p-6 sm:p-7 shadow-sm">
                  <h3 className="font-display text-[20px] font-extrabold text-ink mb-1">
                    {t('abas.criarConta')}
                  </h3>
                  <p className="text-[13px] text-ink-2 mb-5">
                    {fromBolaoInvite ? t('criar.chamadaBolao') : t('criar.chamada')}
                  </p>
                  {/* O mesmo Google da aba Entrar: sem caixa antes. Conta nova
                      aceita os termos na volta, na tela de aceite (#607). */}
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={googleLoading}
                    onClick={handleGoogleSignIn}
                    className="w-full rounded-rebrand-md h-11 bg-white border-line text-ink hover:bg-canvas hover:text-ink gap-2 font-semibold"
                  >
                    <GoogleIcon />
                    {googleLoading ? t('google.carregando') : t('google.acao')}
                  </Button>
                  <div className="flex items-center gap-3 my-4">
                    <div className="h-px flex-1 bg-line" />
                    <span className="text-[11px] uppercase tracking-wide text-ink-3">{t('ou')}</span>
                    <div className="h-px flex-1 bg-line" />
                  </div>
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-name" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.nome')}
                      </Label>
                      <Input
                        id="signup-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                        placeholder={t('campos.nomeExemplo')}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.email')}
                      </Label>
                      <Input
                        id="signup-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                        placeholder={t('campos.emailExemplo')}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-password" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                          {t('campos.senha')}
                        </Label>
                        <CampoDeSenha
                          id="signup-password"
                          value={password}
                          onChange={setPassword}
                          required
                          autoComplete="new-password"
                          className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="confirm-password" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                          {t('campos.confirmar')}
                        </Label>
                        <CampoDeSenha
                          id="confirm-password"
                          value={confirmPassword}
                          onChange={setConfirmPassword}
                          required
                          autoComplete="new-password"
                          className="bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-pais" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.pais')}
                      </Label>
                      <SeletorDePais
                        id="signup-pais"
                        valor={pais}
                        aoEscolher={(novo) => {
                          setPais(novo);
                          // O país SUGERE o código; quem quiser outro troca ao lado.
                          setPhoneCountryCode(ddiDoPais(novo));
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-phone" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.telefone')}
                      </Label>
                      <div className="flex gap-2">
                        <Select value={phoneCountryCode} onValueChange={setPhoneCountryCode}>
                          <SelectTrigger className="w-[110px] bg-canvas border-line text-ink h-11 rounded-rebrand-md">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="theme-bolao bg-white border-line text-ink">
                            {/* ⚠️ A lista vinha escrita à mão aqui, com OITO países —
                                e sem Peru nem México, dois dos quatro do lançamento:
                                quem mora lá não conseguia cadastrar telefone. Agora
                                vem do catálogo, e país novo entra num lugar só. */}
                            {DDIS.map((p) => (
                              <SelectItem
                                key={p.ddi}
                                value={p.ddi}
                                className="gap-2 focus:bg-sand-100 focus:text-forest"
                              >
                                <span className="flex items-center gap-2">
                                  <BandeiraDoPais codigo={p.codigo} nome={p.nome} />
                                  {p.ddi}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          id="signup-phone"
                          type="tel"
                          placeholder={t('campos.telefoneExemplo')}
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                          className="flex-1 bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                          required
                        />
                      </div>
                      <p className="text-[11px] text-ink-3 mt-0.5">
                        {t('campos.telefoneAjuda')}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="referral-code" className="text-[12px] font-semibold text-ink-2 uppercase tracking-wide">
                        {t('campos.codigo')} <span className="text-ink-3 normal-case font-normal">{t('campos.opcional')}</span>
                      </Label>
                      <Input
                        id="referral-code"
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="ABC123"
                        maxLength={6}
                        className="font-mono text-center text-[15px] tracking-wider bg-canvas border-line text-ink h-11 rounded-rebrand-md focus-visible:border-forest focus-visible:ring-forest/20"
                      />
                      {referralCode && (
                        <p className="text-[11px] text-forest font-medium mt-0.5 flex items-center gap-1">
                          <Check className="w-3 h-3" /> {t('campos.codigoRegistrado')}
                        </p>
                      )}
                    </div>
                    {/* Logo antes do botão, como nas outras plataformas. Ela só
                        vale para o cadastro por e-mail: o Google pede o aceite
                        na volta, na tela de aceite (#607). */}
                    <CaixaDeAceite id="signup-termos" marcada={aceitouTermos} aoMudar={setAceitouTermos} />
                    <Button
                      type="submit"
                      variant="forest"
                      size="lg"
                      disabled={loading || !aceitouTermos}
                      className="w-full rounded-rebrand-md h-11"
                    >
                      {loading ? t('criar.carregando') : t('abas.criarConta')}
                    </Button>
                  </form>
                </div>
              </TabsContent>
            </Tabs>

            {/* Na aba Criar conta quem fala dos termos é a caixa de aceite (#604);
                a frase solta fica só para quem está entrando. */}
            {aba === "signin" && (
              <p className="text-[11px] text-ink-3 text-center mt-5">
                {t('termos')}
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Auth;
