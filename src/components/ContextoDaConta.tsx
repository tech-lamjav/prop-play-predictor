import { useContextoDaConta } from '@/hooks/use-contexto-da-conta';

/**
 * Casca de montagem do `useContextoDaConta`: grava na conta o fuso do
 * navegador, para o Betinho falar no relógio da pessoa. Componente-sentinela,
 * monta uma vez e não desenha nada — o mesmo padrão do `IdentidadeAnalytics`.
 */
export const ContextoDaConta = () => {
  useContextoDaConta();
  return null;
};
