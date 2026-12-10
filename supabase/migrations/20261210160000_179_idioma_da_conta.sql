-- ============================================================================
-- 179 — o seletor de idioma do site grava a escolha na conta
-- ============================================================================
-- Spec na issue #620, ticket #623.
--
-- A pessoa troca o idioma do Betinho por dois caminhos: o `/idioma` no bot e o
-- seletor do site. Os dois gravam em `users.idioma` (migration 178). O bot
-- grava pelo servidor; o site, por esta função.
--
-- Função, e não UPDATE direto do navegador, pelo mesmo motivo do fuso: o valor
-- é conferido aqui. Um idioma fora da lista seria barrado pela restrição da
-- coluna e viraria erro na tela de quem só queria trocar de língua.
--
-- Nulo apaga a escolha, e isso é de propósito: devolve a pessoa ao recuo pelo
-- país do cadastro, que é o estado de quem nunca escolheu.
-- ============================================================================

create or replace function public.gravar_idioma_da_conta(p_idioma text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_idioma is not null and p_idioma not in ('pt', 'es') then
    return;
  end if;

  update users
     set idioma = p_idioma
   where id = auth.uid()
     and idioma is distinct from p_idioma;
end;
$$;

revoke execute on function public.gravar_idioma_da_conta(text) from public, anon, authenticated;
grant execute on function public.gravar_idioma_da_conta(text) to authenticated;

-- O site precisa LER o idioma da conta para abrir nele num aparelho novo. A
-- política da tabela já deixa cada pessoa ler a própria linha; nada a fazer.
