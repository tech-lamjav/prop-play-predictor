// Chaves de sessionStorage pra atravessar o redirect do OAuth (Google).
// O browser sai do app e volta em /auth/callback, então location.state e o
// estado React do /auth se perdem — guardamos destino pós-login e código de
// indicação antes de sair, e o AuthCallback consome (e limpa) na volta.
export const OAUTH_REDIRECT_KEY = 'oauth_redirect_target';
export const OAUTH_REFERRAL_KEY = 'oauth_referral_code';
// O país do seletor da tela de entrar: o Google não devolve país, e o
// checkout cobra pela moeda do país da conta (#591).
export const OAUTH_COUNTRY_KEY = 'oauth_country';
// A caixa de aceite dos termos marcada na aba Criar conta (#604): na volta, o
// AuthCallback grava o aceite na conta. Ausente = a pessoa não passou pela caixa.
export const OAUTH_TERMS_KEY = 'oauth_terms_accepted';
