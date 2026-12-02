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
          {/* Era `solido` — âmbar chapado, o tratamento mais forte da
              paleta — pra dizer "Suplemento". Tipo de conteúdo é metadado,
              e isso acendia a quina de cada um dos nove cards. */}
          <Selo tom="imagem">{noticia ? t("seloNoticia") : tipo}</Selo>
        </>
      }
    >
      {/* Sem `mt-auto` aqui: quem empurra o bloco pro pé do card é o
          `justify-end` do CardMidia. Os dois juntos separavam o título do
          resto e o texto subia pra cima da arte clara. */}
      {/* `h3`, não `p`. O card de mesa já usava heading; este não, então
          os nove cards do catálogo não contribuíam cabeçalho nenhum — quem
          navega por heading no leitor de tela passava direto pela seção
          inteira e caía nas mesas. */}
      <h3
        className={`titulo-display leading-tight transition-colors duration-200 ease-[--ease-suave] group-hover:text-primary ${
          destaque ? "titulo-bloco" : "text-xl"
        }`}
      >
        {suplemento.titulo}
      </h3>
      <p className={`mt-2 text-sm text-foreground/70 ${destaque ? "line-clamp-3" : "line-clamp-2"}`}>
        {suplemento.resumo}
      </p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {noticia && <Selo tom="neutro">{tipo}</Selo>}
        <Selo>{suplemento.sistemas?.nome ?? t("generico")}</Selo>
        <Selo tom="sucesso">{t("gratuito")}</Selo>
      </div>
    </CardMidia>
  );
}
