"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, ChevronLeft, ChevronRight, Dices } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Container } from "@/components/site/container";
import { Reveal } from "@/components/site/reveal";
import { FundoSemImagem } from "@/components/site/card-midia";
import { ICONE_TIPO, TIPO_SUPLEMENTO, TRAMA_TIPO, type TipoSuplemento } from "@/lib/suplementos/labels";
import type { SuplementoCardData } from "@/lib/suplementos/publico";

/**
 * A estante: os últimos suplementos, de pé, como material impresso.
 *
 * O que havia aqui era a mesma trilha horizontal de cards 16:9 usada na
 * seção de cima — três fileiras de retângulos iguais em sequência, com a
 * arte deitada e o texto embaixo. Era a forma de carrossel mais vista da
 * internet, e o conteúdo dela não é um post: é PDF, mapa, tabela, ficha.
 * Coisa que se guarda e se leva pra mesa.
 *
 * Então eles ficam de pé. Formato alto, lombada à esquerda com o tipo
 * escrito na vertical, capa ocupando o resto, e uma tábua de madeira
 * desenhada sob a fileira com a sombra de cada peça caindo nela. No hover
 * a peça SOBE e a lombada acende em âmbar — o gesto de puxar um livro da
 * prateleira, que é exatamente o que o clique faz.
 *
 * Não há inclinação aqui de propósito. O herói já usa fichas tortas, e
 * papel largado na mesa e livro na estante são duas ideias diferentes: se
 * tudo torce, nada torce. Livro em pé é reto.
 *
 * A última peça da fileira é o "ver todos" — a estante continua pra fora
 * da tela e termina numa porta, em vez de simplesmente acabar.
 *
 * Isto é cliente por causa das setas e da régua de progresso. O conteúdo
 * em si não depende de JavaScript: sem ele a fileira rola com o dedo e com
 * a roda, e os links funcionam.
 */
export function EstanteSuplementos({
  suplementos,
  total,
}: {
  suplementos: SuplementoCardData[];
  /** Quantos existem no catálogo inteiro — vai na peça final da fileira. */
  total: number;
}) {
  const t = useTranslations("Home.suplementosRecentes");
  const tSup = useTranslations("Suplementos");
  const tNav = useTranslations("Home.eventos");

  const trilho = useRef<HTMLUListElement>(null);
  const [temAntes, setTemAntes] = useState(false);
  const [temDepois, setTemDepois] = useState(false);
  const [progresso, setProgresso] = useState(0);

  useEffect(() => {
    const el = trilho.current;
    if (!el) return;

    function medir() {
      const e = trilho.current;
      if (!e) return;
      const sobra = e.scrollWidth - e.clientWidth;
      setTemAntes(e.scrollLeft > 8);
      setTemDepois(e.scrollLeft < sobra - 8);
      setProgresso(sobra > 0 ? e.scrollLeft / sobra : 0);
    }

    medir();
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      el.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, []);

  function andar(direcao: 1 | -1) {
    const el = trilho.current;
    if (!el) return;
    // Um "passo" é a largura da primeira peça mais o vão — assim o clique
    // encaixa numa peça, em vez de parar no meio de uma.
    const primeira = el.firstElementChild as HTMLElement | null;
    const vao = parseFloat(getComputedStyle(el).columnGap || "18") || 18;
    el.scrollBy({ left: ((primeira?.offsetWidth ?? el.clientWidth * 0.8) + vao) * direcao, behavior: "smooth" });
  }

  const botao =
    "grid size-9 place-items-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur-md transition-[opacity,transform,border-color] duration-200 ease-[--ease-suave] hover:border-primary/50 hover:text-primary active:scale-[0.94]";

  return (
    <Reveal className="estante relative overflow-hidden py-20 sm:py-28">
      {/* A luz que cai sobre a estante, vinda de cima à esquerda. */}
      <span aria-hidden className="estante-luz pointer-events-none absolute inset-x-0 top-0 h-80" />

      <Container className="relative">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div className="max-w-2xl">
            <h2 className="titulo-display titulo-secao titulo-revela">{t("titulo")}</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">{t("subtitulo")}</p>
          </div>
          {/*
            As setas ficam AQUI, no cabeçalho, e não flutuando sobre a
            fileira. Flutuando elas tapavam a última peça — a porta do "ver
            todos" — justamente quando a pessoa chegava nela: o controle
            cobria o destino pra onde ele levava. Em tela de toque somem,
            porque lá o gesto é natural e o polegar cobriria o botão.
          */}
          <div className="flex shrink-0 items-center gap-4">
            <Link
              href="/suplementos"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              {t("verTodos")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                aria-label={tNav("anterior")}
                onClick={() => andar(-1)}
                className={`${botao} ${temAntes ? "opacity-100" : "pointer-events-none opacity-35"}`}
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <button
                type="button"
                aria-label={tNav("proximo")}
                onClick={() => andar(1)}
                className={`${botao} ${temDepois ? "opacity-100" : "pointer-events-none opacity-35"}`}
              >
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </Container>

      <div className="relative mt-10 sm:mt-12">
        <ul
          ref={trilho}
          className="sangria-alinhada trilha-sem-barra flex snap-x snap-mandatory items-end gap-4 overflow-x-auto pb-6 pt-4 sm:gap-5"
        >
          {suplementos.map((s) => {
            const chaveTipo = s.tipo as TipoSuplemento;
            const Icone = ICONE_TIPO[chaveTipo] ?? Dices;
            return (
              <li key={s.slug} className="w-[13.5rem] shrink-0 snap-start sm:w-[15.5rem]">
                <Link href={`/suplementos/${s.slug}`} className="estante-peca group">
                  <div aria-hidden className="estante-arte">
                    {s.capa_url ? (
                      <Image
                        src={s.capa_url}
                        alt=""
                        fill
                        className="object-cover transition-transform duration-500 ease-[--ease-suave] group-hover:scale-[1.06]"
                        sizes="(min-width: 640px) 248px, 216px"
                      />
                    ) : (
                      <FundoSemImagem icone={Icone} chave={s.slug} trama={TRAMA_TIPO[chaveTipo]} />
                    )}
                  </div>

                  {/* A lombada. Carrega o tipo escrito na vertical e é ela
                      que acende quando o ponteiro chega — a peça está sendo
                      puxada pela lombada, como um livro de verdade. */}
                  <div aria-hidden className="estante-lombada">
                    <span className="estante-lombada-texto">
                      {TIPO_SUPLEMENTO[chaveTipo]?.rotulo ?? s.tipo}
                    </span>
                  </div>

                  <div aria-hidden className="estante-veu" />

                  <span className="estante-selo">{tSup("gratuito")}</span>

                  <div className="estante-texto">
                    <h3 className="titulo-display line-clamp-3 text-base leading-tight transition-colors duration-200 ease-[--ease-suave] group-hover:text-primary sm:text-lg">
                      {s.titulo}
                    </h3>
                    <span className="mt-1.5 block truncate text-xs text-foreground/60">
                      {s.sistemas?.nome ?? tSup("generico")}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}

          {/* A porta no fim da estante. */}
          <li className="w-[13.5rem] shrink-0 snap-start sm:w-[15.5rem]">
            <Link href="/suplementos" className="estante-peca estante-porta group">
              <span className="estante-porta-numero">{total}</span>
              <span className="mt-2 block font-heading text-base font-bold leading-tight text-foreground">
                {t("verTodos")}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{t("todosGratis")}</span>
              <ArrowRight
                aria-hidden
                className="mt-4 size-5 text-primary transition-transform duration-200 ease-[--ease-suave] group-hover:translate-x-1"
              />
            </Link>
          </li>
        </ul>

        {/* A tábua: o fio de luz onde as peças se apoiam. Começa alinhado ao
            título e corre até sair pela direita, como a própria fileira. */}
        <div aria-hidden className="estante-tabua" />
      </div>

      {/* Quanto falta da fileira. Barra, e não bolinhas: bolinha não diz
          tamanho quando a lista cresce. */}
      <Container className="relative mt-6">
        <div className="h-px w-full max-w-xs overflow-hidden bg-border">
          <div
            className="h-full bg-primary transition-[width] duration-200 ease-[--ease-suave]"
            style={{ width: `${Math.max(12, progresso * 100)}%` }}
          />
        </div>
      </Container>
    </Reveal>
  );
}
