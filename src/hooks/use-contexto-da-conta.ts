/**
 * O que o servidor precisa saber sobre o navegador da pessoa, gravado na conta.
 *
 * O Betinho roda no servidor e fala com a pessoa no relógio dela (#620): o
 * resumo das 10h chega às 10h de Bogotá, e não às 10h de Brasília. O servidor
 * não tem como perguntar ao navegador em que fuso ele está — então o site conta,
 * uma vez por sessão, para cada pessoa que entra.
 *
 * Sobrescreve de propósito (a regra está na função do banco): o navegador de
 * agora é o melhor sinal de onde a pessoa está.
 *
 * ⚠️ FALHAR AQUI NÃO APARECE PARA NINGUÉM. Sem o fuso, o servidor recua para o
 * fuso principal do país do cadastro, e depois para Brasília — que é o que a
 * pessoa recebia antes. Por isso o erro é engolido, e não vira aviso na tela.
 */

import { useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/integrations/supabase/client';
import { fusoDoNavegador } from '@/config/pais-do-fuso';

export function useContextoDaConta(): void {
  const { user, isLoading } = useAuth();
  const gravadoPara = useRef<string | null>(null);

  useEffect(() => {
    if (isLoading || !user?.id) return;
    if (gravadoPara.current === user.id) return;
    gravadoPara.current = user.id;

    const fuso = fusoDoNavegador();
    if (!fuso) return;

    void Promise.resolve(
      createClient().rpc('gravar_fuso_da_conta', { p_fuso: fuso }),
    ).catch(() => {
      /* sem fuso gravado, o servidor recua pelo país: ver o comentário acima */
    });
  }, [user?.id, isLoading]);
}
