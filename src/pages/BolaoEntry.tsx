import React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { temSessaoGuardada } from '@/lib/sessao-guardada';
import LandingBolao from '@/pages/LandingBolao';
import BolaoHome from '@/pages/BolaoHome';

/**
 * Decide entre landing pública e dashboard autenticado em /bolao:
 *  - Logado → BolaoHome (lista de bolões + criar)
 *  - Deslogado → LandingBolao (landing pública pra SEO + conversão)
 *  - Carregando a sessão → a landing, se o navegador nem tem sessão guardada;
 *    senão nada (evita flicker).
 *
 * Por que a landing já no carregamento (#638): o /bolao chega com a landing
 * pré-renderizada no HTML. Desenhar `null` primeiro apagaria a página na frente
 * de quem está deslogado e a redesenharia logo depois. Sem sessão guardada, o
 * `getSession` vai responder "deslogado" de qualquer jeito.
 */
const BolaoEntry: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [semSessao] = React.useState(() => !temSessaoGuardada());

  if (isLoading) return semSessao ? <LandingBolao /> : null;
  if (user) return <BolaoHome />;
  return <LandingBolao />;
};

export default BolaoEntry;
