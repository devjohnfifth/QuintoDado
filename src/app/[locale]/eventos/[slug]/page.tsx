import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Calendar, Globe, MapPin, Ticket, Clock, LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaSessao } from "@/lib/supabase/usuario-da-sessao";
import { meusDadosPessoais } from "@/lib/auth/dados-pessoais";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { formatBRL } from "@/lib/format";
import { ingressoGratuito } from "@/lib/eventos/ingresso";
import {
  temVariosDias,
  periodoPorExtenso,
  pedacosDoAdesivo,
  horarioDoEvento,
  periodoParaJsonLd,
} from "@/lib/eventos/periodo";
import { MesaCard, type MesaCardData } from "@/components/site/mesa-card";
import { Container, HEROI_SOB_CABECALHO } from "@/components/site/container";
import { FundoSemImagem } from "@/components/site/card-midia";
import { GradeAdaptavel } from "@/components/site/grade-adaptavel";
import { BarraAcaoMovel } from "@/components/site/barra-acao-movel";
import { buttonVariants } from "@/components/ui/button";
import { ComprarIngressoButton } from "./comprar-ingresso-button";
import { GaleriaLightbox } from "./galeria-lightbox";
import bannerOg from "@/assets/brand/banner-og.webp";
import { jsonLdSeguro } from "@/lib/json-ld";

async function buscarEvento(slug: string) {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data: evento } = await supabase
    .from("eventos")
    .select(
      // Sem `chave_pix` e `whatsapp_confirmacao`: são dados de pagamento e
      // saem só pela dadosPagamentoAction, pra quem tem sessão.
      "id, titulo, subtitulo, descricao, banner_url, modalidade, cidade_uf, local, data_inicio, data_fim, horario_inicio, horario_fim, capacidade_maxima, ingressos_vendidos, vendas_abertas, status",
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!evento) return null;

  const [{ data: tipos }, { data: mesas }, { data: imagens }, { data: apoiadores }, { data: atracoes }, { data: mestresData }] =
    await Promise.all([
      supabase
        .from("evento_ingresso_tipos")
        .select("id, nome, descricao, preco_centavos, limite_mesas, quantidade_maxima, ingressos_vendidos_tipo")
        .eq("evento_id", evento.id)
        .eq("ativo", true)
        .order("ordem"),
      supabase
        .from("mesas")
        .select(
          "slug, titulo, modalidade, cidade_uf, classificacao, nivel_experiencia, preco_centavos, frequencia, data_inicio, horario_inicio, horario_fim, vagas_total, min_jogadores, banner_url, sistemas(nome, slug), sistema_outro, vagas_preenchidas, jogadores_aprovados, eventos(titulo)",
        )
        .eq("evento_id", evento.id)
        .in("status", ["publicada", "confirmada", "em_andamento"])
        .order("data_inicio"),
      supabase.from("evento_imagens").select("url").eq("evento_id", evento.id).order("ordem"),
      supabase.from("evento_apoiadores").select("nome, logo_url, link").eq("evento_id", evento.id).order("ordem"),
      supabase.from("evento_atracoes").select("horario, titulo, descricao").eq("evento_id", evento.id).order("ordem"),
      supabase
        .from("evento_mestres")
        .select("profiles(nome_exibicao, username, avatar_url, bio)")
        .eq("evento_id", evento.id)
        .order("ordem"),
    ]);

  const mestres = (mestresData ?? [])
    .map(
      (m) =>
        m.profiles as unknown as {
          nome_exibicao: string;
          username: string;
          avatar_url: string | null;
          bio: string | null;
        } | null,
    )
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const user = await usuarioDaSessao();

  let ingressoExistente: { status: string; motivo_recusa: string | null } | null = null;
  let nomeCompletoAtual: string | null = null;
  let telefoneAtual: string | null = null;
  if (user) {
    const [{ data: ingressoData }, perfil] = await Promise.all([
      supabase
        .from("evento_ingressos")
        .select("status, motivo_recusa")
        .eq("evento_id", evento.id)
        .eq("usuario_id", user.id)
        .maybeSingle(),
      // Dados pessoais vêm pela função, não pela coluna (migration 20261115210000).
      meusDadosPessoais(supabase),
    ]);
    ingressoExistente = ingressoData;
    nomeCompletoAtual = perfil?.nome_completo ?? null;
    telefoneAtual = perfil?.telefone ?? null;
  }

  return {
    evento,
    tipos: tipos ?? [],
    mesas: (mesas ?? []) as unknown as MesaCardData[],
    imagens: (imagens ?? []).map((i) => i.url),
    apoiadores: apoiadores ?? [],
    atracoes: atracoes ?? [],
    mestres,
    logado: Boolean(user),
    ingressoExistente,
    nomeCompletoAtual,
    telefoneAtual,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resultado = await buscarEvento(slug);
  if (!resultado) return { title: "Evento não encontrado — Quinto Dado" };

  const { evento } = resultado;
  // A cidade entra no título e na descrição porque é assim que se procura
  // evento: "evento de RPG em Belo Horizonte", não só pelo nome dele.
  // O título é o que ranqueia: "evento de RPG em Belo Horizonte" é a busca
  // que traz gente pro presencial, e não existe equivalente pro online —
  // ali o que vale é o nome do evento.
  const online = evento.modalidade === "online";
  const title = online
    ? `${evento.titulo} — evento online de RPG — Quinto Dado`
    : `${evento.titulo} — evento de RPG em ${evento.cidade_uf} — Quinto Dado`;
  const description = online
    ? `${evento.subtitulo || evento.descricao.slice(0, 120)} Evento online de RPG de mesa, de qualquer lugar do Brasil.`
    : `${evento.subtitulo || evento.descricao.slice(0, 120)} Evento presencial de RPG de mesa em ${evento.cidade_uf}.`;
  const imagem = evento.banner_url
    ? [{ url: evento.banner_url, width: 1200, height: 630 }]
    : [{ url: bannerOg.src, width: bannerOg.width, height: bannerOg.height }];

  return {
    title,
    description,
    alternates: { canonical: `/eventos/${slug}` },
    openGraph: { title, description, locale, type: "website", images: imagem },
    twitter: { card: "summary_large_image", title, description, images: imagem.map((i) => i.url) },
  };
}

export default async function EventoDetalhePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Eventos");
  const resultado = await buscarEvento(slug);
  if (!resultado) notFound();

  const {
    evento,
    tipos,
    mesas,
    imagens,
    apoiadores,
    atracoes,
    mestres,
    logado,
    ingressoExistente,
    nomeCompletoAtual,
    telefoneAtual,
  } = resultado;

  /*
   * O período inteiro, não só o primeiro dia.
   *
   * Isto aqui montava a data à mão a partir de `data_inicio` e ignorava
   * `data_fim` — que existia no banco e só chegava ao JSON-LD. Um evento de
   * 12 a 14 de dezembro aparecia como "12 DEZ" no adesivo da capa e como
   * "sábado, 12 de dezembro" na linha de informações, nos dois casos como
   * se durasse um dia. Ver `lib/eventos/periodo`.
   */
  const variosDias = temVariosDias(evento.data_inicio, evento.data_fim);
  const dataFormatada = periodoPorExtenso(evento.data_inicio, evento.data_fim);
  const adesivo = pedacosDoAdesivo(evento.data_inicio, evento.data_fim);
  const horario = horarioDoEvento(evento.horario_inicio, evento.horario_fim, variosDias);
  const esgotado = Boolean(evento.capacidade_maxima && evento.ingressos_vendidos >= evento.capacidade_maxima);
  const menorPreco = tipos.length > 0 ? Math.min(...tipos.map((tp) => tp.preco_centavos)) : null;
  // Botão do topo e barra fixa do celular só quando dá pra comprar de fato.
  // Evento encerrado continua visível (migration 20261115230000), mas não
  // vende mais: sem o `status` aqui, um evento com `vendas_abertas` esquecido
  // em true continuaria oferecendo ingresso depois de acontecer.
  const jaAconteceu = evento.status === "encerrado";
  const vendaAtiva =
    !jaAconteceu && evento.vendas_abertas && !esgotado && tipos.length > 0 && !ingressoExistente;
  const statusIngresso: Record<string, string> = {
    pendente: t("statusPendente"),
    aprovado: t("statusAprovado"),
    recusado: t("statusRecusado"),
    cancelado: t("statusCancelado"),
  };

  /*
   * A página de evento não tinha dado estruturado nenhum. `Event` é o tipo
   * que o Google mostra em destaque na busca (data, local e ingresso direto
   * no resultado), então é o que mais rende aqui.
   */
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const precoMinimo = tipos.length > 0 ? Math.min(...tipos.map((t) => t.preco_centavos)) : null;
  const eventoLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: evento.titulo,
    description: evento.subtitulo || evento.descricao.slice(0, 300),
    // O `endDate` era `data_fim` sem hora nenhuma, que o Google lê como
    // meia-noite — seis horas a mais num evento que acaba às 18h.
    ...periodoParaJsonLd(evento.data_inicio, evento.data_fim, evento.horario_inicio, evento.horario_fim),
    eventStatus: "https://schema.org/EventScheduled",
    // O schema.org tem tipo próprio pro online, e o Google usa isso pra
    // decidir se mostra o evento numa busca por cidade. Mandar `Place` com
    // cidade nula seria dado estruturado inválido.
    eventAttendanceMode:
      evento.modalidade === "online"
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
    location:
      evento.modalidade === "online"
        ? { "@type": "VirtualLocation", url: `${site}/eventos/${slug}` }
        : {
            "@type": "Place",
            name: evento.local || evento.cidade_uf,
            address: { "@type": "PostalAddress", addressLocality: evento.cidade_uf, addressCountry: "BR" },
          },
    image: evento.banner_url ? [evento.banner_url] : [`${site}${bannerOg.src}`],
    organizer: { "@type": "Organization", name: "Quinto Dado", url: site },
    url: `${site}/eventos/${slug}`,
    ...(precoMinimo !== null
      ? {
          offers: {
            "@type": "Offer",
            price: (precoMinimo / 100).toFixed(2),
            priceCurrency: "BRL",
            url: `${site}/eventos/${slug}`,
            availability: esgotado
              ? "https://schema.org/SoldOut"
              : "https://schema.org/InStock",
          },
        }
      : {}),
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("breadcrumbInicio"), item: site },
      { "@type": "ListItem", position: 2, name: t("titulo"), item: `${site}/eventos` },
      { "@type": "ListItem", position: 3, name: evento.titulo, item: `${site}/eventos/${slug}` },
    ],
  };

  return (
    <article className={vendaAtiva ? "pb-24 sm:pb-0" : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(eventoLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd) }} />
      {/* Capa sangrada, com a data em bloco de calendário ao lado do título:
          num evento, a data é a informação que decide, e ela estava perdida
          no meio de uma fileira de pílulas cinzas. */}
      <section className={`${HEROI_SOB_CABECALHO} textura-grao relative isolate flex min-h-[22rem] items-end overflow-hidden sm:min-h-[28rem]`}>
        <div aria-hidden className="absolute inset-0 -z-20">
          {evento.banner_url ? (
            <Image src={evento.banner_url} alt="" fill className="object-cover" sizes="100vw" priority />
          ) : (
            <FundoSemImagem chave={slug} />
          )}
        </div>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/75 to-background/25"
        />

        <Container className="pb-10 pt-20 sm:pb-14">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex min-w-0 items-end gap-5">
              <div className="painel-alto flex size-20 shrink-0 flex-col items-center justify-center rounded-2xl sm:size-24">
                {/* `topo` é null em evento de vários dias: dia da semana não
                    se aplica a três dias diferentes. E o número vira o
                    intervalo, então encolhe pra caber. */}
                {adesivo.topo && <span className="rotulo-caps text-muted-foreground">{adesivo.topo}</span>}
                <span
                  className={`titulo-display text-primary ${variosDias ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"}`}
                >
                  {adesivo.destaque}
                </span>
                <span className="rotulo-caps text-muted-foreground">{adesivo.base}</span>
              </div>
              <div className="min-w-0">
                {/* Diz logo de cara que já passou: quem chega pelo Google num
                    evento antigo precisa entender isso antes de procurar
                    ingresso. */}
                {jaAconteceu && (
                  <p className="mb-2 inline-flex w-fit items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("seloEncerrado")}
                  </p>
                )}
                <h1 className="titulo-display titulo-pagina">{evento.titulo}</h1>
                {evento.subtitulo && <p className="mt-2 text-lg text-foreground/80">{evento.subtitulo}</p>}
                {jaAconteceu && (
                  <p className="mt-3 max-w-xl text-sm text-muted-foreground">{t("jaAconteceuCorpo")}</p>
                )}
              </div>
            </div>
            {vendaAtiva && (
              <a
                href="#ingressos"
                className={buttonVariants({ variant: "marca", size: "lg", className: "hidden sm:inline-flex" })}
              >
                <Ticket className="size-4" aria-hidden />
                {t("verIngressos")}
              </a>
            )}
          </div>
        </Container>
      </section>

      <Container className="pb-12 pt-10 sm:pb-16">
        <ul className="flex flex-wrap gap-2 text-sm">
          <li className="flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1.5">
            <Calendar className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="first-letter:uppercase">{dataFormatada}</span>
          </li>
          {horario && (
            <li className="flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1.5">
              <Clock className="size-4 shrink-0 text-primary" aria-hidden />
              {/* Em vários dias o horário é a janela de CADA dia. Sem
                  dizer isso, "10:00–18:00" lê como evento de uma tarde. */}
              {horario.porDia ? t("horarioPorDia", { horario: horario.texto }) : horario.texto}
            </li>
          )}
          <li className="flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1.5">
            {evento.modalidade === "online" ? (
              <>
                <Globe className="size-4 shrink-0 text-primary" aria-hidden />
                {t("online")}
              </>
            ) : (
              <>
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                {evento.local ? `${evento.local} — ` : ""}
                {evento.cidade_uf}
              </>
            )}
          </li>
        </ul>

        <p className="mt-6 max-w-3xl whitespace-pre-line text-muted-foreground">{evento.descricao}</p>

        <section id="ingressos" className="mt-12 scroll-mt-24">
          <h2 className="titulo-display titulo-secao flex items-center gap-2.5">
            <Ticket className="size-6 shrink-0 text-primary" aria-hidden />
            {t("ingressos")}
          </h2>

          {/* Lotação do evento: o número existia no banco e não aparecia em
              lugar nenhum pra quem decide comprar. */}
          {evento.capacidade_maxima ? (
            <div className="mt-5 rounded-2xl painel p-4">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted-foreground">
                  {t("lotacao", { vendidos: evento.ingressos_vendidos, total: evento.capacidade_maxima })}
                </span>
                <span className="tabular-nums text-primary">
                  {Math.round((evento.ingressos_vendidos / evento.capacidade_maxima) * 100)}%
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-marca"
                  style={{
                    width: `${Math.min(100, Math.round((evento.ingressos_vendidos / evento.capacidade_maxima) * 100))}%`,
                  }}
                />
              </div>
            </div>
          ) : null}

          {ingressoExistente ? (
            <div className="mt-4 rounded-2xl border border-border bg-card/60 p-5 text-sm">
              <p className="font-medium">{statusIngresso[ingressoExistente.status] ?? ingressoExistente.status}</p>
              {ingressoExistente.status === "recusado" && ingressoExistente.motivo_recusa && (
                <p className="mt-1 text-muted-foreground">{t("motivo", { motivo: ingressoExistente.motivo_recusa })}</p>
              )}
            </div>
          ) : esgotado ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              {t("esgotado")}
            </p>
          ) : tipos.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              {t("semIngressos")}
            </p>
          ) : (
            <div
              className={`mt-4 grid gap-4 sm:grid-cols-2 ${tipos.length === 2 || tipos.length === 4 ? "" : "lg:grid-cols-3"}`}
            >
              {tipos.map((tipo) => {
                const tipoEsgotado = Boolean(
                  tipo.quantidade_maxima && tipo.ingressos_vendidos_tipo >= tipo.quantidade_maxima,
                );
                // Quantos ainda cabem neste tipo. Só vira aviso quando está
                // acabando — "restam 40" não apressa ninguém.
                const restamTipo =
                  tipo.quantidade_maxima !== null && tipo.quantidade_maxima !== undefined
                    ? tipo.quantidade_maxima - tipo.ingressos_vendidos_tipo
                    : null;
                const acabando = restamTipo !== null && restamTipo > 0 && restamTipo <= 10;
                return (
                  <div key={tipo.id} className="relative flex flex-col rounded-2xl painel-alto p-5">
                    {/* Picote de ingresso, igual ao card de mesa: duas
                        mordidas e a linha tracejada separando o talão. */}
                    <span aria-hidden className="absolute -left-3 top-24 size-6 rounded-full bg-background" />
                    <span aria-hidden className="absolute -right-3 top-24 size-6 rounded-full bg-background" />

                    <p className="titulo-display titulo-bloco">{tipo.nome}</p>
                    {tipo.descricao && <p className="mt-1 text-sm text-muted-foreground">{tipo.descricao}</p>}

                    <span aria-hidden className="my-4 border-t-2 border-dashed border-border/70" />

                    {/* Zero não é "R$ 0,00": isso lê como erro de cadastro. */}
                    <p className="titulo-display text-4xl text-primary">
                      {ingressoGratuito(tipo.preco_centavos) ? t("gratuito") : formatBRL(tipo.preco_centavos)}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {tipo.limite_mesas ? t("limiteMesas", { n: tipo.limite_mesas }) : t("qualquerMesa")}
                    </p>
                    {acabando && (
                      <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {t("restamIngressos", { n: restamTipo })}
                      </p>
                    )}
                    <div className="mt-auto pt-5">
                      {jaAconteceu ? (
                        <p className="rounded-full border border-dashed border-border px-3 py-2.5 text-center text-sm text-muted-foreground">
                          {t("jaAconteceu")}
                        </p>
                      ) : !evento.vendas_abertas ? (
                        <p className="rounded-full border border-dashed border-border px-3 py-2.5 text-center text-sm text-muted-foreground">
                          {t("vendasFechadas")}
                        </p>
                      ) : tipoEsgotado ? (
                        <p className="rounded-full border border-dashed border-border px-3 py-2.5 text-center text-sm text-muted-foreground">
                          {t("tipoEsgotado")}
                        </p>
                      ) : !logado ? (
                        <Link
                          href={{ pathname: "/entrar", query: { next: `/eventos/${slug}` } }}
                          className={buttonVariants({ variant: "marca", className: "w-full" })}
                        >
                          <LogIn className="size-4" aria-hidden />
                          {/* "Comprar" num ingresso de graça promete uma
                              cobrança que não existe — e é o primeiro texto
                              que quem não tem conta lê. */}
                          {ingressoGratuito(tipo.preco_centavos)
                            ? t("entrarPraParticipar")
                            : t("entrarPraComprar")}
                        </Link>
                      ) : (
                        <ComprarIngressoButton
                          eventoId={evento.id}
                          tipoId={tipo.id}
                          tipoNome={tipo.nome}
                          precoCentavos={tipo.preco_centavos}
                          slug={slug}
                          nomeCompletoAtual={nomeCompletoAtual}
                          telefoneAtual={telefoneAtual}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {(atracoes.length > 0 || mestres.length > 0) && (
          <div className={`mt-12 gap-8 ${atracoes.length > 0 && mestres.length > 0 ? "grid sm:grid-cols-3" : ""}`}>
            {atracoes.length > 0 && (
              <section className={mestres.length > 0 ? "sm:col-span-2" : ""}>
                <h2 className="font-heading text-2xl font-bold">{t("programacao")}</h2>
                <ol className="mt-4 space-y-4 border-l-2 border-primary/30 pl-4">
                  {atracoes.map((a, i) => (
                    <li key={i}>
                      {a.horario && (
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                          <Clock className="size-3.5 shrink-0" aria-hidden />
                          {a.horario}
                        </p>
                      )}
                      <p className="font-medium">{a.titulo}</p>
                      {a.descricao && <p className="text-sm text-muted-foreground">{a.descricao}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {mestres.length > 0 && (
              <section className={atracoes.length > 0 ? "sm:col-span-1" : ""}>
                <h2 className="font-heading text-2xl font-bold">{t("mestres")}</h2>
                <ul className="mt-4 grid gap-3">
                  {mestres.map((m) => (
                    <li key={m.username} className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 p-4">
                      {m.avatar_url ? (
                        <Image
                          src={m.avatar_url}
                          alt={m.nome_exibicao}
                          width={44}
                          height={44}
                          className="size-11 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-marca text-sm font-bold">
                          {m.nome_exibicao.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium">{m.nome_exibicao}</p>
                        <p className="truncate text-sm text-muted-foreground">{m.bio || `@${m.username}`}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {mesas.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-2xl font-bold">{t("mesasDoEvento")}</h2>
            <div className="mt-4">
              <GradeAdaptavel
                itens={mesas}
                chave={(m) => m.slug}
                variante="lista"
                render={(mesa) => <MesaCard mesa={mesa} />}
              />
            </div>
          </section>
        )}

        {imagens.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-2xl font-bold">{t("galeria")}</h2>
            <GaleriaLightbox imagens={imagens} />
          </section>
        )}

        {apoiadores.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-2xl font-bold">{t("apoiadores")}</h2>
            <ul className="mt-4 flex flex-wrap items-center gap-4">
              {apoiadores.map((a, i) => {
                const logo = (
                  <Image
                    src={a.logo_url}
                    alt={a.nome}
                    width={72}
                    height={72}
                    className="size-16 rounded-lg border border-border object-cover"
                  />
                );
                return (
                  <li key={i}>
                    {a.link ? (
                      <a
                        href={a.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={a.nome}
                        className="block transition-opacity hover:opacity-80"
                      >
                        {logo}
                      </a>
                    ) : (
                      <span title={a.nome}>{logo}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </Container>

      {vendaAtiva && menorPreco !== null && (
        <BarraAcaoMovel
          rotulo={ingressoGratuito(menorPreco) ? t("gratuito") : t("aPartirDe", { preco: formatBRL(menorPreco) })}
          acao={
            <a href="#ingressos" className={buttonVariants({ variant: "marca" })}>
              <Ticket className="size-4" aria-hidden />
              {t("verIngressos")}
            </a>
          }
        />
      )}
    </article>
  );
}
