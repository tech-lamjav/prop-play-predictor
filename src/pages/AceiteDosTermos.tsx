import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { createClient } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { CaixaDeAceite } from "@/components/CaixaDeAceite";
import { gravarAceite } from "@/lib/aceite-dos-termos";
import { getRedirectTarget } from "@/lib/post-login";

/**
 * A tela de aceite de quem ganhou conta pelo Google sem passar pela caixa
 * (#607) — tipicamente quem clicou em "Continuar com o Google" na aba Entrar
 * sem ter conta. O AuthCallback manda para cá, com o destino que já tinha
 * resolvido em `state.from`; aceitando, a pessoa segue para ele.
 *
 * Não há como passar sem aceitar: a saída é encerrar a sessão.
 */
const AceiteDosTermos = () => {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const location = useLocation();
  const [marcada, setMarcada] = useState(false);
  const [gravando, setGravando] = useState(false);
  const supabase = createClient();

  const continuar = async () => {
    setGravando(true);
    const ok = await gravarAceite(supabase);
    setGravando(false);
    if (!ok) {
      toast({ title: t("avisos.erro"), description: t("aceite.falhou"), variant: "destructive" });
      return;
    }
    // Mesma validação contra open redirect do login.
    navigate(getRedirectTarget(location.state, "/onboarding?src=signup"), { replace: true });
  };

  const sair = async () => {
    await supabase.auth.signOut().catch(() => {});
    navigate("/auth", { replace: true });
  };

  return (
    <div className="theme-bolao min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-line rounded-rebrand-xl p-6 sm:p-7 shadow-sm">
        <h1 className="font-display text-[20px] font-extrabold text-ink mb-1">{t("aceite.titulo")}</h1>
        <p className="text-[13px] text-ink-2 mb-5">{t("aceite.chamada")}</p>
        <div className="rounded-rebrand-md border border-line bg-canvas p-3 mb-5">
          <CaixaDeAceite id="aceite-termos" marcada={marcada} aoMudar={setMarcada} />
        </div>
        <Button
          type="button"
          variant="forest"
          size="lg"
          disabled={!marcada || gravando}
          onClick={continuar}
          className="w-full rounded-rebrand-md h-11"
        >
          {gravando ? t("aceite.gravando") : t("aceite.continuar")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={sair}
          className="w-full mt-2 text-ink-2"
        >
          {t("aceite.sair")}
        </Button>
      </div>
    </div>
  );
};

export default AceiteDosTermos;
