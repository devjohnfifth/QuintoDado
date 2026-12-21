import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Container } from "@/components/site/container";
import { Reveal } from "@/components/site/reveal";
import { buttonVariants } from "@/components/ui/button";
import { SITE_LINKS } from "@/lib/site-links";
import { CIDADES_PRESENCIAIS, CIDADE_NO_MAPA, SLUG_CIDADE } from "@/lib/mesas/cidades";
import { MAPA, SILHUETA_BRASIL, projetar } from "@/lib/mesas/silhueta-brasil";
import { buscarMesasPresenciais } from "@/app/[locale]/presencial/mesas-presenciais";

/**
 * O reino: onde o Quinto Dado acontece.
 *
 * A home dizia "online e presencial" em texto desde o herói, e a pessoa de
 * Fortaleza tinha de ler até o rodapé pra descobrir que a cidade dela está na
 * lista. Um mapa responde isso num relance — e responde a pergunta oposta
 * junto: quem NÃO está nas cinco vê o selo do online, que é a maioria das
 * mesas, em vez de concluir que o site não é pra ela.
 *
 * As cidades vêm de `CIDADES_PRESENCIAIS` e as contagens do banco. Nada é
 * escrito à mão aqui: cidade nova entra no mapa sozinha (e o TypeScript exige
 * a coordenada dela em `CIDADE_NO_MAPA`), e um ponto só acende quando existe
 * mesa aberta de verdade. Mapa com luz falsa é promessa que a listagem
 * desmente dois cliques depois.
 *
 * Três coisas fazem o desenho parecer carta náutica e não clipart:
 *
 *   · a silhueta TRAÇADA de uma referência de verdade (271 pontos), com a
 *     foz do Amazonas, o bico do Nordeste e a ponta do Rio Grande do Sul;
 *   · a GRADE de paralelos e meridianos, recortada pelo país — é ela que
 *     diz "isto é um mapa" antes de qualquer rótulo ser lido;
 *   · a luz entrando pelo alto à esquerda, como no resto do site.
 *
 * Os nomes das cidades são HTML sobre o SVG, posicionados em %, e não
 * `<text>` dentro dele. Texto de SVG encolhe junto com o viewBox: num
 * celular os cinco nomes caíam pra 9px. Em HTML o tamanho é o da página.
 *
 * Na paleta "luz de mesa": o Brasil é o objeto na sombra (roxo), a cidade
 * com mesa é onde a luz cai (âmbar). Se tudo acendesse, nada acenderia.
 */
export async function MapaDoReino() {
  const t = await getTranslations("Home.reino");
  const mesas = await buscarMesasPresenciais();

  const porCidade = new Map<string, number>();
  for (const mesa of mesas) {
    const cidade = mesa.cidade_uf;
    if (!cidade) continue;
    porCidade.set(cidade, (porCidade.get(cidade) ?? 0) + 1);
  }

  // Posição de cada cidade, já em unidades do viewBox e em % da caixa.
  const pontos = CIDADES_PRESENCIAIS.map((cidade) => {
    const geo = CIDADE_NO_MAPA[cidade];
    const { x, y } = projetar(geo.lat, geo.lon);
    return {
      cidade,
      x,
      y,
      lado: geo.lado,
      acesa: (porCidade.get(cidade) ?? 0) > 0,
      esq: `${(x / MAPA.largura) * 100}%`,
      topo: `${(y / MAPA.altura) * 100}%`,
    };
  });

  return (
    <Reveal className="relative overflow-hidden py-20 sm:py-28">
      <Container>
        <h2 className="titulo-display titulo-secao titulo-revela max-w-3xl">{t("titulo")}</h2>
        <p className="mt-4 max-w-2xl text-lg text-foreground/75">{t("subtitulo")}</p>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14">
          <div className="relative mx-auto w-full max-w-xl">
            {/*
              O mapa é decorativo: tudo que ele mostra está na lista ao lado,
              em texto, com link. Leitor de tela não perde nada — e não
              precisa ouvir 271 coordenadas de um traçado.
            */}
            <svg
              aria-hidden
              viewBox={`0 0 ${MAPA.largura} ${MAPA.altura}`}
              className="h-auto w-full overflow-visible"
            >
              <defs>
                {/* O portal do "online": a sombra roxa cobrindo o país inteiro. */}
                <radialGradient id="reino-portal" cx="50%" cy="46%" r="52%">
                  <stop offset="0%" stopColor="var(--qd-secundaria)" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="var(--qd-secundaria)" stopOpacity="0" />
                </radialGradient>

                {/* A luz do abajur: entra pelo alto à esquerda, como no herói. */}
                <linearGradient id="reino-luz" x1="12%" y1="0%" x2="88%" y2="100%">
                  <stop offset="0%" stopColor="var(--qd-primaria)" stopOpacity="0.16" />
                  <stop offset="46%" stopColor="var(--qd-secundaria)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--qd-secundaria)" stopOpacity="0.05" />
                </linearGradient>

                {/* Recorta a grade pelo contorno do país. */}
                <clipPath id="reino-recorte">
                  <path d={SILHUETA_BRASIL} />
                </clipPath>
              </defs>

              <circle cx="244" cy="236" r="238" fill="url(#reino-portal)" />

              <path d={SILHUETA_BRASIL} fill="url(#reino-luz)" />

              {/*
                Paralelos e meridianos a cada 40 unidades do viewBox. Não têm
                valor cartográfico e não fingem ter: são a textura que faz o
                olho ler "mapa" em vez de "mancha".
              */}
              <g clipPath="url(#reino-recorte)" className="stroke-secondary/25" strokeWidth="0.75">
                {Array.from({ length: 12 }, (_, i) => (
                  <line key={`h${i}`} x1="0" x2={MAPA.largura} y1={i * 40 + 12} y2={i * 40 + 12} />
                ))}
                {Array.from({ length: 12 }, (_, i) => (
                  <line key={`v${i}`} y1="0" y2={MAPA.altura} x1={i * 40 + 12} x2={i * 40 + 12} />
                ))}
              </g>

              <path
                d={SILHUETA_BRASIL}
                fill="none"
                className="stroke-secondary/70"
                strokeWidth="1.25"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {pontos.map((p) => (
                <g key={p.cidade} transform={`translate(${p.x} ${p.y})`}>
                  {p.acesa ? <circle r="17" className="reino-pulso fill-primary/25" /> : null}
                  <circle
                    r={p.acesa ? 5 : 4}
                    className={p.acesa ? "fill-primary" : "fill-background stroke-secondary"}
                    strokeWidth="1.75"
                  />
                  {p.acesa ? <circle r="9" className="fill-none stroke-primary/45" strokeWidth="1" /> : null}
                </g>
              ))}
            </svg>

            {/*
              Os nomes, em HTML sobre o SVG. Somem abaixo de `sm`: ali o mapa
              cabe em ~335px e cinco rótulos viram sopa de letrinha. A lista
              logo abaixo nomeia as cinco em tamanho de leitura, com link.
            */}
            <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
              {pontos.map((p) => (
                <span
                  key={p.cidade}
                  className={`absolute -translate-y-1/2 whitespace-nowrap text-[13px] font-medium ${
                    p.lado === "direita" ? "translate-x-3" : "-translate-x-[calc(100%+0.75rem)]"
                  } ${p.acesa ? "text-foreground" : "text-muted-foreground"}`}
                  style={{ left: p.esq, top: p.topo }}
                >
                  {p.cidade}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {/*
              O online vem PRIMEIRO na lista, acima das cinco cidades: é a
              maioria das mesas e é a resposta pra maioria de quem lê. Pôr as
              cidades na frente faria a pessoa de fora procurar a dela, não
              achar, e parar de ler.
            */}
            <div className="relative overflow-hidden rounded-2xl border border-secondary/40 bg-secondary/10 p-4">
              <span
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--qd-secundaria)_55%,transparent),transparent_70%)]"
              />
              <p className="relative font-heading font-bold text-foreground">{t("online.titulo")}</p>
              <p className="relative mt-0.5 text-sm text-foreground/75">{t("online.texto")}</p>
            </div>

            <ul className="grid gap-2">
              {pontos.map((p) => {
                const quantas = porCidade.get(p.cidade) ?? 0;
                return (
                  <li key={p.cidade}>
                    <Link
                      href={`/presencial/${SLUG_CIDADE[p.cidade]}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-4 py-3 transition-colors duration-200 ease-[--ease-suave] hover:border-primary/40 hover:bg-foreground/[0.03]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className={`size-2 shrink-0 rounded-full ${quantas > 0 ? "bg-primary" : "border border-muted-foreground/60"}`}
                        />
                        <span className="truncate font-medium text-foreground">{p.cidade}</span>
                      </span>
                      <span className={`shrink-0 text-xs ${quantas > 0 ? "text-primary" : "text-muted-foreground"}`}>
                        {quantas > 0 ? t("comMesa", { n: quantas }) : t("semMesa")}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/presencial"
              className={buttonVariants({ variant: "outline", className: "mt-1 rounded-full" })}
            >
              {t("cta")}
            </Link>

            <p className="mt-3 text-sm text-muted-foreground">
              <span className="block font-medium text-foreground/80">{t("foraDaLista")}</span>
              <a
                href={SITE_LINKS.whatsappComunidade}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-primary/50 underline-offset-4 transition-colors hover:text-foreground"
              >
                {t("foraDaListaTexto")}
              </a>
            </p>
          </div>
        </div>
      </Container>
    </Reveal>
  );
}
