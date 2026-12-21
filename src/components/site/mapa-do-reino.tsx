import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Container } from "@/components/site/container";
import { buttonVariants } from "@/components/ui/button";
import { SITE_LINKS } from "@/lib/site-links";
import { CIDADES_PRESENCIAIS, PONTO_NO_MAPA, SLUG_CIDADE } from "@/lib/mesas/cidades";
import { buscarMesasPresenciais } from "@/app/[locale]/presencial/mesas-presenciais";

/**
 * A silhueta do Brasil, em unidades do viewBox 0 0 480 520.
 *
 * Desenhada a partir de latitude/longitude reais (mesma conversão de
 * `PONTO_NO_MAPA`), passando pelos pontos que dão a forma: Monte Caburaí no
 * alto, Oiapoque, a foz do Amazonas, a curva do Nordeste até o Cabo Branco —
 * o ponto mais a leste —, a costa descendo por Salvador e Rio, o Chuí lá
 * embaixo, e a volta pelo oeste por Uruguaiana, Corumbá e o Acre.
 *
 * Não é um mapa cartográfico e não tenta ser: é um contorno reconhecível no
 * tamanho em que aparece na tela. A referência que originou esta seção
 * desenhava um borrão arredondado que não lia como Brasil nenhum.
 */
const BRASIL =
  "M173.2 25.4 L179.8 42.2 L214.3 65.6 L236.5 63.1 L258.7 59.4 L268.6 36.1" +
  "L276.4 53.3 L283.1 84 L303.1 102.4 L314.2 98.7 L337.5 109.8 L349.7 120.9" +
  "L377.4 125.8 L388.5 125.8 L414.1 135.6 L436.3 151.6 L450.7 161.4 L455.1 177.4" +
  "L454 189.1 L445.1 209.4 L429.6 224.1 L414.1 249.5 L408.5 272 L405.7 307.7" +
  "L394.1 339.6 L375.2 371.6 L361.9 371.6 L327.5 385.1 L303.1 403.5 L303.1 429.3" +
  "L289.7 450.2 L248.7 504.9 L225.4 469.9 L207.6 455.8 L235.3 403.5 L223.1 366.7" +
  "L202 323.6 L200.9 288 L175.4 274.5 L128.8 242.5 L116.6 222.9 L88.8 213" +
  "L69.2 224.7 L20.2 182.3 L65.5 143 L68.8 108.6 L96.6 91.7 L108.8 80.3" +
  "L125.5 53.3 Z";

/**
 * Ato VI · O reino: onde o Quinto Dado acontece.
 *
 * A home dizia "online e presencial" em texto desde o herói, e a pessoa de
 * Fortaleza tinha de ler até o rodapé pra descobrir que a cidade dela está na
 * lista. Um mapa responde isso num relance — e responde a pergunta oposta
 * junto: quem NÃO está nas cinco vê o selo do online, que é a maioria das
 * mesas, em vez de concluir que o site não é pra ela.
 *
 * As cidades vêm de `CIDADES_PRESENCIAIS` e as contagens do banco. Nada é
 * escrito à mão aqui: cidade nova entra no mapa sozinha (e o TypeScript exige
 * o ponto dela em `PONTO_NO_MAPA`), e um ponto só acende quando existe mesa
 * aberta de verdade. Mapa com luz falsa é promessa que a listagem desmente
 * dois cliques depois.
 *
 * Na paleta "luz de mesa": o Brasil é o objeto na sombra (roxo), a cidade com
 * mesa é onde a luz cai (âmbar). Se tudo acendesse, nada acenderia.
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

  return (
    <section className="py-20 sm:py-24">
      <Container>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{t("ato")}</p>
        <h2 className="titulo-display titulo-secao titulo-revela mt-3 max-w-3xl">{t("titulo")}</h2>
        <p className="mt-4 max-w-2xl text-lg text-foreground/75">{t("subtitulo")}</p>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
          {/*
            O mapa é decorativo: tudo que ele mostra está na lista ao lado, em
            texto, com link. Leitor de tela não perde nada — e não precisa
            ouvir vinte coordenadas de um traçado.
          */}
          <div aria-hidden className="relative mx-auto w-full max-w-xl">
            <svg viewBox="0 0 480 520" className="h-auto w-full overflow-visible">
              <defs>
                <radialGradient id="reino-portal" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--qd-secundaria)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="var(--qd-secundaria)" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* O portal do "online": a sombra roxa cobrindo o país inteiro. */}
              <circle cx="250" cy="280" r="230" fill="url(#reino-portal)" />

              <path
                d={BRASIL}
                className="fill-secondary/[0.14] stroke-secondary/50"
                strokeWidth="1.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {CIDADES_PRESENCIAIS.map((cidade) => {
                const ponto = PONTO_NO_MAPA[cidade];
                const acesa = (porCidade.get(cidade) ?? 0) > 0;
                return (
                  <g key={cidade} transform={`translate(${ponto.x} ${ponto.y})`}>
                    {acesa ? (
                      <circle r="16" className="reino-pulso fill-primary/25" />
                    ) : null}
                    <circle
                      r="5.5"
                      className={acesa ? "fill-primary" : "fill-none stroke-secondary"}
                      strokeWidth="2"
                    />
                    <text
                      x={ponto.lado === "direita" ? 12 : -12}
                      y="4"
                      textAnchor={ponto.lado === "direita" ? "start" : "end"}
                      /* No celular o mapa cabe em ~335px e estes nomes caem
                         pra uns 9px — ilegíveis. Somem, e só os pontos ficam:
                         a lista logo abaixo nomeia as cinco cidades em
                         tamanho de leitura e com link. */
                      className={`hidden font-sans text-[13px] sm:block ${
                        acesa ? "fill-foreground" : "fill-muted-foreground"
                      }`}
                    >
                      {cidade}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col gap-3">
            {/*
              O online vem PRIMEIRO na lista, acima das cinco cidades: é a
              maioria das mesas e é a resposta pra maioria de quem lê. Pôr as
              cidades na frente faria a pessoa de fora procurar a dela, não
              achar, e parar de ler.
            */}
            <div className="rounded-2xl border border-secondary/40 bg-secondary/10 p-4">
              <p className="font-heading font-bold text-foreground">{t("online.titulo")}</p>
              <p className="mt-0.5 text-sm text-foreground/75">{t("online.texto")}</p>
            </div>

            <ul className="grid gap-2">
              {CIDADES_PRESENCIAIS.map((cidade) => {
                const quantas = porCidade.get(cidade) ?? 0;
                return (
                  <li key={cidade}>
                    <Link
                      href={`/presencial/${SLUG_CIDADE[cidade]}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-4 py-3 transition-colors duration-200 ease-[--ease-suave] hover:border-primary/40 hover:bg-foreground/[0.03]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className={`size-2 shrink-0 rounded-full ${quantas > 0 ? "bg-primary" : "border border-muted-foreground/60"}`}
                        />
                        <span className="truncate font-medium text-foreground">{cidade}</span>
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
    </section>
  );
}
