import { getTranslations } from "next-intl/server";
import { Container } from "@/components/site/container";
import { Reveal } from "@/components/site/reveal";

type Casa = { selo: string; titulo: string; texto: string };

/**
 * A trilha: "do sofá à mesa em quatro casas".
 *
 * É um tabuleiro. O peão com o "5" percorre a trilha conforme a página
 * desce, e as quatro casas são as etapas reais de entrar numa mesa.
 *
 * Por que tabuleiro e não lista numerada: a objeção que esta seção responde
 * não é "quais são os passos", é "isso aí deve ser complicado". Uma lista
 * de quatro itens não desarma isso — ela parece burocracia. Um peão andando
 * quatro casas mostra que o caminho é curto antes de o visitante ler uma
 * palavra.
 *
 * ZERO JavaScript. O peão anda com `offset-path` + `animation-timeline:
 * view()`, o mesmo mecanismo que já move o parallax do herói e encolhe o
 * cabeçalho. A referência que originou esta seção recalculava o caminho na
 * mão a cada scroll e a cada resize; aqui o `offset-path` é escrito nas
 * unidades do próprio viewBox do SVG, então quem redimensiona é o SVG e não
 * sobra conta pra ninguém fazer. Sem `animation-timeline` (ou com
 * "reduzir movimento" ligado) o peão simplesmente fica parado na primeira
 * casa e a seção continua legível — nada do conteúdo depende do movimento.
 */
export async function TrilhaCasas() {
  const t = await getTranslations("Home.trilha");
  const casas = t.raw("casas") as Casa[];

  return (
    <Reveal className="textura-grao relative overflow-hidden border-y border-border/50 bg-superficie py-20 sm:py-28">
      <Container className="relative">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary/80">{t("ato")}</p>
        <h2 className="titulo-display titulo-secao titulo-revela mt-3 max-w-xl">{t("titulo")}</h2>
        <p className="mt-4 max-w-md text-muted-foreground">{t("subtitulo")}</p>

        {/*
          Celular: as casas viram uma coluna com um fio vertical ligando os
          selos — o caminho sinuoso não cabe em 360px sem virar rabisco.
          A partir de `lg` entra o tabuleiro de verdade.
        */}
        <ol className="mt-12 grid gap-7 lg:hidden">
          {casas.map((casa) => (
            <li key={casa.selo} className="relative flex gap-4 pl-1">
              <span className="trilha-selo">{casa.selo}</span>
              <div className="min-w-0 pt-1">
                <h3 className="font-heading text-lg font-semibold text-foreground">{casa.titulo}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{casa.texto}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="trilha-tabuleiro relative mt-16 hidden lg:block">
          <svg
            className="w-full"
            viewBox="0 0 1200 420"
            fill="none"
            aria-hidden
            preserveAspectRatio="xMidYMid meet"
          >
            {/* A trilha. Pontilhada porque é caminho, não régua nem barra de
                progresso: o visitante não está "70% completo", ele está
                vendo quantas casas faltam. */}
            <path
              d="M90 90 C 300 90, 300 330, 480 330 S 760 70, 900 110 S 1120 290, 1110 330"
              stroke="currentColor"
              className="text-border"
              strokeWidth="3"
              strokeDasharray="2 14"
              strokeLinecap="round"
            />
            {/* O peão. `trilha-peao` liga o offset-path a esta mesma curva. */}
            <g className="trilha-peao">
              <circle r="21" className="fill-secondary" />
              <circle r="21" className="fill-none stroke-primary" strokeWidth="2" />
              <text
                textAnchor="middle"
                y="7"
                className="fill-primary-foreground font-heading"
                fontSize="20"
                fontWeight="800"
              >
                5
              </text>
            </g>
          </svg>

          {/* As casas ficam sobre o SVG, ancoradas nos mesmos pontos da curva
              (em %, pra acompanharem o SVG quando a tela muda de largura). */}
          {casas.map((casa, i) => (
            <div key={casa.selo} className={`trilha-casa trilha-casa-${i + 1}`}>
              <span className="trilha-selo">{casa.selo}</span>
              <h3 className="mt-3 font-heading text-lg font-semibold text-foreground">{casa.titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{casa.texto}</p>
            </div>
          ))}
        </div>
      </Container>
    </Reveal>
  );
}
