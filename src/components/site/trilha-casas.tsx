import { getTranslations } from "next-intl/server";
import { Container } from "@/components/site/container";
import { Reveal } from "@/components/site/reveal";
import { TrilhaPalco } from "@/components/site/trilha-palco";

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
 * POR QUE ESTA SEÇÃO É CLARA, E É A ÚNICA. O site é escuro porque a cena é
 * uma mesa no escuro, iluminada por um abajur. Rolando, esta é a hora em que
 * a luz acende: a página inteira vira a superfície da mesa, de papel, com o
 * tabuleiro desenhado nela. Não é "modo claro" — é o foco do abajur ocupando
 * a tela toda por uma seção, e é por isso que funciona uma vez só. A troca
 * de fundo é feita com os tokens da paleta reescritos em `.secao-clara`
 * (globals.css), então todo utilitário aqui dentro (`text-foreground`,
 * `text-primary`, as bordas) já sai na versão clara sozinho.
 *
 * Três coisas se movem juntas, todas penduradas na mesma variável
 * `--trilha-p` (0 a 1) que o <TrilhaPalco /> escreve: o peão anda, o
 * caminho se desenha em âmbar atrás dele, e cada casa acende quando ele
 * chega nela. Uma fonte de verdade só — não dá pra sair de sincronia.
 *
 * A primeira versão disto tentou ser zero JavaScript, com
 * `animation-timeline: view()`, e NÃO ANDAVA: elemento de SVG não recebe
 * o tique do scroll, e a feature não existe no Safari nem no Firefox. O
 * porquê inteiro está em trilha-palco.tsx.
 *
 * Com "reduzir movimento" ligado, ou sem JavaScript nenhum, a seção
 * continua legível: o caminho aparece pontilhado e as quatro casas estão
 * todas lá, em texto. Nada do conteúdo depende do movimento.
 */
export async function TrilhaCasas() {
  const t = await getTranslations("Home.trilha");
  const casas = t.raw("casas") as Casa[];

  return (
    <Reveal className="secao-clara textura-grao relative overflow-hidden py-20 sm:py-28">
      {/* O foco do abajur sobre a mesa: o centro claro, as quinas puxando
          pro papel velho. É o que impede o fundo claro de virar um
          retângulo branco chapado no meio do site. */}
      <span aria-hidden className="mesa-luz pointer-events-none absolute inset-0" />
      {/* O veio da madeira sob o papel, quase invisível. */}
      <span aria-hidden className="mesa-veio pointer-events-none absolute inset-0" />

      <Container className="relative">
        <h2 className="titulo-display titulo-secao titulo-revela max-w-xl">{t("titulo")}</h2>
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

        <TrilhaPalco className="trilha-palco trilha-tabuleiro relative mt-16 hidden lg:block">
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
              className="text-foreground/25"
              strokeWidth="3"
              strokeDasharray="2 14"
              strokeLinecap="round"
            />
            {/*
              O rastro: a MESMA curva, em âmbar, revelada conforme o peão
              avança. `pathLength="100"` normaliza o traço pra 100 unidades,
              então o dasharray no CSS não depende do comprimento real —
              nem precisa ser medido em JavaScript, que é como isto
              costuma ser feito.
            */}
            <path
              d="M90 90 C 300 90, 300 330, 480 330 S 760 70, 900 110 S 1120 290, 1110 330"
              pathLength="100"
              stroke="currentColor"
              className="trilha-rastro text-primary"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* O peão. `trilha-peao` liga o offset-path a esta mesma curva. */}
            <g className="trilha-peao">
              <circle r="21" className="fill-secondary" />
              <circle r="21" className="fill-none stroke-primary" strokeWidth="2" />
              <text
                textAnchor="middle"
                y="7"
                className="fill-[var(--qd-fundo)] font-heading"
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
        </TrilhaPalco>
      </Container>
    </Reveal>
  );
}
