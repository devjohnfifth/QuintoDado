import { useTranslations } from "next-intl";
import { Dices, Sparkles } from "lucide-react";
import { TIPO_SUPLEMENTO, type TipoSuplemento, ICONE_TIPO, TRAMA_TIPO } from "@/lib/suplementos/labels";
import type { SuplementoCardData } from "@/lib/suplementos/publico";
import { CardMidia } from "@/components/site/card-midia";
import { Selo } from "@/components/site/selo";

export function SuplementoCard({
  suplemento,
  destaque = false,
  noticia = false,
}: {
  suplemento: SuplementoCardData;
  destaque?: boolean;
  /** No carrossel de notícias: selo "Novo" + "Suplemento", e o tipo desce pros selos de baixo. */
  noticia?: boolean;
}) {
  const t = useTranslations("Suplementos");
  const chaveTipo = suplemento.tipo as TipoSuplemento;
  const tipo = TIPO_SUPLEMENTO[chaveTipo]?.rotulo ?? suplemento.tipo;

  return (
    <CardMidia
      href={`/suplementos/${suplemento.slug}`}
      imagem={suplemento.capa_url}
      // A capa gerada herda a cara do tipo: ícone e trama próprios, em vez
      // do mesmo dado roxo em todos.
      iconeSemImagem={ICONE_TIPO[chaveTipo] ?? Dices}
      tramaSemImagem={TRAMA_TIPO[chaveTipo]}
      destaque={destaque}
      selosImagem={
        <>
          {!suplemento.publicado ? (
            <Selo tom="alerta" className="bg-alerta text-black">
              {t("rascunho")}
            </Selo>
          ) : noticia ? (
            <Selo tom="imagem" icone={Sparkles}>
              {t("novo")}
            </Selo>
          ) : (
            <span />
          )}
          <Selo tom="solido">{noticia ? t("seloNoticia") : tipo}</Selo>
        </>
      }
    >
      <p
        className={`font-heading font-bold leading-tight transition-colors group-hover:text-primary ${destaque ? "text-2xl" : "text-lg"}`}
      >
        {suplemento.titulo}
      </p>
      <p className={`mt-1 text-sm text-muted-foreground ${destaque ? "line-clamp-4" : "line-clamp-3"}`}>{suplemento.resumo}</p>
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {noticia && <Selo tom="neutro">{tipo}</Selo>}
        <Selo>{suplemento.sistemas?.nome ?? t("generico")}</Selo>
        <Selo tom="sucesso">{t("gratuito")}</Selo>
      </div>
    </CardMidia>
  );
}
