/**
 * O que o servidor precisa saber sobre o navegador da pessoa, e o que o
 * navegador precisa saber sobre a conta.
 *
 * O Betinho roda no servidor e fala com a pessoa no idioma e no relógio dela
 * (#620). O servidor não tem como perguntar ao navegador — então o site conta,
 * uma vez por sessão, para cada pessoa que entra:
 *
 *  1. O FUSO do navegador vai para a conta (#621). Sobrescreve de propósito: o
 *     navegador de agora é o melhor sinal de onde a pessoa está.
 *  2. O IDIOMA anda nos dois sentidos (#623), pela tabela de
 *     `sincronizarIdiomaDaConta`: a escolha feita no site vai para a conta, e a
 *     conta (escolhida pelo `/idioma` no bot ou em outro aparelho) abre o site
 *     onde o aparelho não tem escolha.
 *
 * ⚠️ FALHAR AQUI NÃO APARECE PARA NINGUÉM. Sem fuso nem idioma na conta, o
 * servidor recua para o país do cadastro e depois para o padrão da casa — que
 * é o que a pessoa recebia antes. Por isso os erros são engolidos, e não viram
 * aviso na tela.
 */

import { useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/integrations/supabase/client';
import { fusoDoNavegador } from '@/config/pais-do-fuso';
import {
  abrirNoIdioma,
  aoEscolherIdioma,
  idiomaDoLink,
  idiomaGuardado,
  lembrarIdiomaDaConta,
} from '@/i18n/init';
import { sincronizarIdiomaDaConta } from '@/i18n/idioma-da-conta';
import type { Idioma } from '@/i18n/idiomas';

function ignorar(): void {
  /* ver o aviso no topo do arquivo */
}

async function gravarIdioma(idioma: Idioma): Promise<void> {
  lembrarIdiomaDaConta(idioma);
  await createClient().rpc('gravar_idioma_da_conta', { p_idioma: idioma });
}

export function useContextoDaConta(): void {
  const { user, isLoading } = useAuth();
  const sincronizadoPara = useRef<string | null>(null);

  // Uma vez por pessoa por carga da página: fuso para a conta, e o idioma
  // nos dois sentidos.
  useEffect(() => {
    if (isLoading || !user?.id) return;
    if (sincronizadoPara.current === user.id) return;
    sincronizadoPara.current = user.id;

    const supabase = createClient();

    const fuso = fusoDoNavegador();
    if (fuso) {
      void Promise.resolve(supabase.rpc('gravar_fuso_da_conta', { p_fuso: fuso })).catch(ignorar);
    }

    void (async () => {
      const { data } = await supabase.from('users').select('idioma').eq('id', user.id).maybeSingle();
      const daConta = data?.idioma ?? null;
      lembrarIdiomaDaConta(daConta);

      const { abrirEm, gravarNaConta } = sincronizarIdiomaDaConta({
        doAparelho: idiomaGuardado(),
        daConta,
        doLink: idiomaDoLink(),
      });
      if (abrirEm) await abrirNoIdioma(abrirEm);
      if (gravarNaConta) await gravarIdioma(gravarNaConta);
    })().catch(ignorar);
  }, [user?.id, isLoading]);

  // Enquanto há alguém logado, a escolha feita no seletor vai para a conta.
  useEffect(() => {
    if (!user?.id) return;
    return aoEscolherIdioma((idioma) => {
      void gravarIdioma(idioma).catch(ignorar);
    });
  }, [user?.id]);
}
