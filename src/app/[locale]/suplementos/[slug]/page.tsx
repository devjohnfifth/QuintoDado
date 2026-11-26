import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Bot, Download, FileText, LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { DescricaoMarkdown } from "@/components/site/descricao-markdown";
import { TabelasAleatorias } from "@/components/site/tabela-aleatoria";
import { FundoSemImagem } from "@/components/site/card-midia";
import { buscarSuplemento, listarSuplementos } from "@/lib/suplementos/publico";
import { Container } from "@/components/site/container";
import { Selo } from "@/components/site/selo";
import { SuplementoCard } from "@/components/site/suplemento-card";
import { buttonVariants } from "@/components/ui/button";
import {
  FORMATO_LABEL,
  TIPO_SUPLEMENTO,
  formatarTamanho,
  type FormatoArquivo,
  type TipoSuplemento,
} from "@/lib/suplementos/labels";
import { CLASSIFICACAO_LABEL } from "@/lib/mesas/labels";
import { jsonLdSeguro } from "@/lib/json-ld";
import bannerOg from "@/assets/brand/banner-og.webp";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "Suplementos" });
  const resultado = await buscarSuplemento(slug);
  if (!resultado) return { title: t("naoEncontrado"), robots: { index: false } };

  const { suplemento: s } = resultado;
  const title = `${s.titulo} — Quinto Dado`;
  const description = s.resumo;
  const imagem = s.capa_url
    ? [{ url: s.capa_url }]
    : [{ url: bannerOg.src, width: bannerOg.width, height: bannerOg.height }];

  return {
    title,
    description,
    alternates: { canonical: `/suplementos/${slug}` },
    openGraph: { title, description, locale, type: "article", images: imagem },
    twitter: { card: "summary_large_image", title, description, images: imagem.map((i) => i.url) },
    // Rascunho só aparece pro admin; nunca pode entrar em índice.
    ...(s.publicado ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function SuplementoPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Suplementos");

  // O RLS devolve null pra rascunho (exceto admin) e pra classificação acima
  // da idade de quem pede — inclusive por URL direta.
  const resultado = await buscarSuplemento(slug);
  if (!resultado) notFound();
  const { suplemento: s, arquivos, tabelas, logado } = resultado;

  // "Mais suplementos": publicados, primeiro os do mesmo sistema ou tipo.
  const relacionados = (await listarSuplementos())
    .filter((r) => r.publicado && r.slug !== s.slug)
    .map((r) => ({ r, peso: (r.sistemas?.slug === s.sistemas?.slug ? 2 : 0) + (r.tipo === s.tipo ? 1 : 0) }))
    .sort((a, b) => b.peso - a.peso)
    .slice(0, 3)
    .map(({ r }) => r);

  const tipo = TIPO_SUPLEMENTO[s.tipo as TipoSuplemento]?.rotulo ?? s.tipo;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("breadcrumbInicio"), item: site },
      { "@type": "ListItem", position: 2, name: t("titulo"), item: `${site}/suplementos` },
      { "@type": "ListItem", position: 3, name: s.titulo, item: `${site}/suplementos/${slug}` },
    ],
  };

  /*
   * Os suplementos só tinham breadcrumb. `CreativeWork` descreve o que a
   * página é de fato — material autoral, gratuito, de um tipo e um sistema —
   * e é o que dá ao buscador motivo pra mostrar a página pra quem procura
   * "tabela de encontros" em vez de só pro nome exato dela.
   */
  const creativeWorkLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: s.titulo,
    description: s.resumo,
    genre: tipo,
    inLanguage: "pt-BR",
    url: `${site}/suplementos/${slug}`,
    ...(s.capa_url ? { image: [s.capa_url] } : {}),
    ...(s.publicado_em ? { datePublished: s.publicado_em } : {}),
    author: { "@type": "Person", name: "Mestre Quintão", url: site },
    publisher: { "@type": "Organization", name: "Quinto Dado", url: site },
    isAccessibleForFree: true,
    ...(s.sistemas?.nome ? { about: s.sistemas.nome } : {}),
    ...(s.licenca_base ? { license: s.licenca_base } : {}),
  };

  return (
    <article>
      {s.publicado && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd) }} />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(creativeWorkLd) }} />
        </>
      )}

      {/* A capa sangra de borda a borda e o título vive em cima dela: antes
          era uma faixa dentro da coluna, com o título solto embaixo, e a peça
          não tinha presença nenhuma. Sem arquivo de capa entra o fundo gerado
          por slug — trocar pela arte real depois não mexe no layout. */}
      <section className="textura-grao relative isolate flex min-h-[22rem] items-end overflow-hidden sm:min-h-[26rem]">
        <div aria-hidden className="absolute inset-0 -z-20">
          {s.capa_url ? (
            <Image src={s.capa_url} alt="" fill priority className="object-cover" sizes="100vw" />
          ) : (
            /* Sem o ícone: numa capa dessa altura ele flutua no meio do
               nada, atrás do título. A trama já dá o recado. */
            <FundoSemImagem chave={s.slug} />
          )}
        </div>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/75 to-background/25"
        />

        <Container className="pb-10 pt-20 sm:pb-14">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground hover:underline">
              {t("breadcrumbInicio")}
            </Link>
            <span aria-hidden>/</span>
            <Link href="/suplementos" className="hover:text-foreground hover:underline">
              {t("titulo")}
            </Link>
            <span aria-hidden>/</span>
            <span className="truncate text-foreground/80">{s.titulo}</span>
          </nav>

          <div className="flex flex-wrap gap-1.5">
            <Selo tom="solido">{tipo}</Selo>
            <Selo>{s.sistemas?.nome ?? t("generico")}</Selo>
            <Selo tom="sucesso">{t("gratuito")}</Selo>
            {s.classificacao !== "livre" && (
              <Selo tom="neutro">{CLASSIFICACAO_LABEL[s.classificacao] ?? s.classificacao}</Selo>
            )}
          </div>

          <h1 className="titulo-display titulo-pagina mt-4">{s.titulo}</h1>
          <p className="mt-4 max-w-[60ch] text-lg text-foreground/80">{s.resumo}</p>
        </Container>
      </section>

      <Container className="py-12 sm:py-16">
      {!s.publicado && (
        <p className="mb-6 rounded-lg border border-alerta/40 bg-alerta/10 px-4 py-2 text-sm text-alerta">
          {t("rascunhoAviso")}
        </p>
      )}

      {s.descricao_md && (
        <div className="mt-6">
          <DescricaoMarkdown texto={s.descricao_md} />
        </div>
      )}

      {s.usa_ia && (
        <p className="mt-6 flex items-center gap-2 rounded-lg border border-border bg-card/60 px-3 py-2 text-sm text-muted-foreground">
          <Bot className="size-4 shrink-0 text-primary" aria-hidden />
          {t("usaIa")}
        </p>
      )}

      {tabelas.length > 0 && (
        <section className="mt-10">
          <h2 className="titulo-display titulo-secao">{t("tabelasTitulo")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("tabelasSubtitulo")}</p>
          <div className="mt-5">
            <TabelasAleatorias tabelas={tabelas} />
          </div>
        </section>
      )}

      {arquivos.length > 0 && (
        <section className="mt-10">
          <h2 className="titulo-display titulo-secao">{t("arquivosTitulo")}</h2>
          <ul className="mt-4 divide-y divide-border/60 rounded-2xl border border-border bg-card/60">
            {arquivos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                <span className="text-xs text-muted-foreground">
                  {FORMATO_LABEL[a.formato as FormatoArquivo] ?? a.formato}
                  {a.tamanho_bytes ? ` · ${formatarTamanho(a.tamanho_bytes)}` : ""}
                </span>
                {logado ? (
                  <a
                    href={`/api/suplementos/baixar/${a.id}`}
                    className={buttonVariants({ variant: "marca" })}
                  >
                    <Download className="size-3.5" aria-hidden />
                    {t("baixar")}
                  </a>
                ) : (
                  <Link
                    href={{ pathname: "/entrar", query: { next: `/suplementos/${slug}` } }}
                    className={buttonVariants({ variant: "outline", className: "rounded-full" })}
                  >
                    <LogIn className="size-3.5" aria-hidden />
                    {t("entrarPraBaixar")}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 space-y-1 border-t border-border/60 pt-6 text-xs text-muted-foreground">
        <p>
          {t("licenca")}{" "}
          <Link href="/licenca-de-uso" className="text-primary hover:underline">
            {t("licencaLink")}
          </Link>
        </p>
        {s.licenca_base && <p>{t("licencaBase", { licenca: s.licenca_base })}</p>}
        {s.atribuicao && <p>{t("atribuicao", { atribuicao: s.atribuicao })}</p>}
        <p className="pt-4">
          <Link href="/suplementos" className="text-primary hover:underline">
            ← {t("voltar")}
          </Link>
        </p>
      </footer>

      {relacionados.length > 0 && (
        <section className="mt-14 border-t border-border/60 pt-10">
          <h2 className="titulo-display titulo-secao">{t("maisSuplementos")}</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relacionados.map((r) => (
              <li key={r.slug}>
                <SuplementoCard suplemento={r} />
              </li>
            ))}
          </ul>
        </section>
      )}
      </Container>
    </article>
  );
}
