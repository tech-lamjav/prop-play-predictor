import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

/** O botão principal da LP: âmbar, com o corte inclinado do conceito (#595). */
export function LpBotaoCta({
  children,
  onClick,
  larguraTotal = false,
}: {
  children: ReactNode;
  onClick: () => void;
  larguraTotal?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 h-[54px] font-bold text-[15.5px] bg-amber text-forest-deep hover:bg-amber-2 hover:text-white shadow-md transition-colors ${
        larguraTotal ? "w-full rounded-rebrand-md px-6" : "lp-corte pl-6 pr-8"
      }`}
    >
      {children}
      <ArrowRight className="h-5 w-5 shrink-0" />
    </button>
  );
}

/** A etiqueta em pílula que abre cada seção. */
export function LpEtiqueta({ children, escura = false }: { children: ReactNode; escura?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full border px-3 py-1 text-[12px] font-semibold ${
        escura ? "border-white/20 bg-white/5 text-amber" : "border-line-2 bg-white text-forest-2"
      }`}
    >
      {children}
    </span>
  );
}
