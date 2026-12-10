import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Router } from 'react-router-dom';
import type { History } from '@remix-run/router';

/**
 * O roteador do site sobre um histórico dado (#633).
 *
 * Existe para não depender do `unstable_HistoryRouter`, que o react-router
 * marca como instável. Faz o mesmo que ele, usando só o `<Router>`, que é API
 * estável: guarda o endereço atual e repinta a cada mudança do histórico.
 *
 * O histórico vem embrulhado por `criarHistoricoPorIdioma`, que esconde o `/es`
 * das rotas e o põe de volta nos links.
 */
export function RoteadorComHistorico({ history, children }: { history: History; children?: ReactNode }) {
  const [estado, setEstado] = useState({ action: history.action, location: history.location });
  // `useLayoutEffect`, e não `useEffect`: uma navegação disparada antes de o
  // efeito rodar seria perdida, e a tela pintaria o endereço anterior.
  useLayoutEffect(
    () => history.listen(({ action, location }) => setEstado({ action, location })),
    [history],
  );
  return (
    <Router location={estado.location} navigationType={estado.action} navigator={history}>
      {children}
    </Router>
  );
}
