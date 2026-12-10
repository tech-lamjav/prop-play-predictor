import { Trans, useTranslation } from "react-i18next";
import { useCaminhoNoIdioma } from "@/i18n/use-caminho-no-idioma";
import { Checkbox } from "@/components/ui/checkbox";

/**
 * A caixa de aceite dos Termos de Uso e da Política de Privacidade (#604).
 *
 * É a mesma no cadastro e na tela de aceite de quem chegou pelo Google: as
 * duas pedem para aceitar a MESMA coisa. Vem desmarcada — o aceite é um ato da
 * pessoa, não um padrão. Os links abrem em outra aba para não perder o que já
 * foi preenchido.
 */
export function CaixaDeAceite({
  id,
  marcada,
  aoMudar,
}: {
  id: string;
  marcada: boolean;
  aoMudar: (marcada: boolean) => void;
}) {
  const { t } = useTranslation("auth");
  const noIdioma = useCaminhoNoIdioma();
  const link = "font-semibold text-forest underline underline-offset-2 hover:text-forest-2";
  return (
    <div className="flex items-start gap-2.5">
      <Checkbox
        id={id}
        checked={marcada}
        onCheckedChange={(v) => aoMudar(v === true)}
        // rounded-[4px] explícito: o tema do /auth arredonda o rounded-sm do
        // padrão até virar círculo, e a caixa passava por opção de rádio.
        className="mt-0.5 rounded-[4px] border-line-2 data-[state=checked]:bg-forest data-[state=checked]:border-forest data-[state=checked]:text-white"
      />
      <label htmlFor={id} className="text-[12px] leading-snug text-ink-2 cursor-pointer">
        <Trans
          t={t}
          i18nKey="aceite.caixa"
          components={{
            termos: <a href={noIdioma("/termos")} target="_blank" rel="noopener noreferrer" className={link} />,
            privacidade: <a href={noIdioma("/privacidade")} target="_blank" rel="noopener noreferrer" className={link} />,
          }}
        />
      </label>
    </div>
  );
}
