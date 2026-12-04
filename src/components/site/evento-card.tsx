import { useTranslations } from "next-intl";
import { Calendar, CalendarDays, Globe, MapPin } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { ingressoGratuito } from "@/lib/eventos/ingresso";
import { periodoCurto, periodoPorExtenso } from "@/lib/eventos/periodo";
import { CardMidia } from "@/components/site/card-midia";
import { Selo } from "@/components/site/selo";

export type EventoCardData = {
  slug: string;
  titulo: string;
  subtitulo: string | null;
  modalidade?: "presencial" | "online" | null;
  cidade_uf: string | null;
  data_inicio: string;
  /* O card não pedia `data_fim` ao banco, então nem tinha como saber que o
     evento durava mais de um dia — mostrava "12 dez" e pronto. */
  data_fim?: string | null;
  banner_url: string | null;
  evento_ingresso_tipos: { preco_centavos: number }[] | null;
};

export function EventoCard({
  evento,
  destaque = false,
  encerrado = false,
}: {
  evento: EventoCardData;
  destaque?: boolean;
  /** Evento que já aconteceu: entra apagado e com selo, sem preço. */
  encerrado?: boolean;
}) {
  const t = useTranslations("Eventos");
  const precos = (evento.evento_ingresso_tipos ?? []).map((tp) => tp.preco_centavos);
  const menorPreco = precos.length > 0 ? Math.min(...precos) : null;


  return (
    <CardMidia
      href={`/eventos/${evento.slug}`}
      imagem={evento.banner_url}
      iconeSemImagem={CalendarDays}
      destaque={destaque}
      selosImagem={
        <>
          <Selo tom="imagem" icone={Calendar}>
            {periodoCurto(evento.data_inicio, evento.data_fim)}
          </Selo>
          <Selo tom={encerrado ? "neutro" : "solido"}>
            {encerrado ? t("seloEncerrado") : t("selo")}
          </Selo>
        </>
      }
      className={encerrado ? "opacity-75 saturate-[0.85]" : undefined}
    >
      <p
        className={`font-heading font-bold leading-tight transition-colors group-hover:text-primary ${destaque ? "text-2xl" : "text-lg"}`}
      >
        {evento.titulo}
      </p>
      {evento.subtitulo && <p className="mt-1 line-clamp-2 text-sm text-foreground/70">{evento.subtitulo}</p>}
      <div className="mt-3 space-y-1.5 text-sm text-foreground/70">
        {destaque && (
          <p className="flex items-center gap-1.5">
            <Calendar className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="first-letter:uppercase">
              {periodoPorExtenso(evento.data_inicio, evento.data_fim)}
            </span>
          </p>
        )}
        {/* Online não tem cidade: o ícone vira o globo e o texto diz a
            modalidade. Antes a linha saía vazia ao lado de um pino de mapa. */}
        <p className="flex items-center gap-1.5">
          {evento.modalidade === "online" ? (
            <>
              <Globe className="size-4 shrink-0 text-primary" aria-hidden />
              {t("online")}
            </>
          ) : (
            <>
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
              {evento.cidade_uf}
            </>
          )}
        </p>
      </div>
      {/* Sem `mt-auto`: o `justify-end` do CardMidia já leva o bloco
          inteiro pro pé, e os dois juntos rasgavam o conteúdo em dois. */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {menorPreco !== null && !encerrado && (
          <Selo tom="marca">
            {ingressoGratuito(menorPreco) ? t("gratuito") : t("aPartirDe", { preco: formatBRL(menorPreco) })}
          </Selo>
        )}
        {destaque && (
          <span className="text-sm font-medium text-primary transition-transform group-hover:translate-x-0.5">
            {t("verEvento")} →
          </span>
        )}
      </div>
    </CardMidia>
  );
}
