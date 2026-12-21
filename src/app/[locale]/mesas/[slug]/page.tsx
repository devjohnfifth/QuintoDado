import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Inbox,
  LogIn,
  MapPin,
  Repeat,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserPlus,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Container, HEROI_SOB_CABECALHO } from "@/components/site/container";
import { Selo } from "@/components/site/selo";
import { CadeirasVagas } from "@/components/site/cadeiras-vagas";
import { FundoSemImagem } from "@/components/site/card-midia";
import { BarraAcaoMovel } from "@/components/site/barra-acao-movel";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaSessao } from "@/lib/supabase/usuario-da-sessao";
import { minhaIdade } from "@/lib/auth/dados-pessoais";
import { contarPendentes } from "@/lib/mesas/vagas";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { formatBRL } from "@/lib/format";
import { SairDaMesaButton } from "./sair-da-mesa-button";
import {
  TIPO_MESA_LABEL,
  MODALIDADE_LABEL,
  CLASSIFICACAO_LABEL,
  NIVEL_LABEL,
  FREQUENCIA_LABEL,
  limiteIdadeClassificacao,
} from "@/lib/mesas/labels";
import { dataFimPrevista } from "@/lib/mesas/horario";
import { jsonLdSeguro } from "@/lib/json-ld";
import { CandidaturaForm } from "./candidatura-form";
import { ShareButton } from "./share-button";
import { SinopseExpansivel } from "./sinopse-expansivel";
import bannerOg from "@/assets/brand/banner-og.webp";
import { iniciais } from "@/lib/perfil/iniciais";

type MesaDetalhe = {
  id: string;
  titulo: string;
  sinopse: string;
  modalidade: "online" | "presencial";
  cidade_uf: string | null;
  tipo: string;
  classificacao: string;
  nivel_experiencia: string;
  preco_centavos: number;
  frequencia: string;
  qtd_sessoes: number | null;
  data_inicio: string;
  horario_inicio: string;
  horario_fim: string;
  vagas_total: number;
  sistemas: { nome: string } | null;
  sistema_outro: string | null;
  mestre_id: string;
  profiles: { nome_exibicao: string; avatar_url: string | null; username: string } | null;
  vagas_preenchidas: number;
  banner_url: string | null;
  jogadores_aprovados: { nome: string; avatar_url: string | null }[] | null;
  evento_id: string | null;
  link_externo: string | null;
  eventos: { slug: string; titulo: string } | null;
};

/** "mesaquest.com.br" vira "MesaQuest" — só pro botão falar o nome do lugar. */
function nomeDoSite(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const nome = host.split(".")[0];
    return nome === "mesaquest" ? "MesaQuest" : nome.charAt(0).toUpperCase() + nome.slice(1);
  } catch {
    return null;
  }
}

async function buscarMesa(slug: string) {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data: mesa } = await supabase
    .from("mesas")
    .select(
      "id, titulo, sinopse, modalidade, cidade_uf, tipo, classificacao, nivel_experiencia, preco_centavos, frequencia, qtd_sessoes, data_inicio, horario_inicio, horario_fim, vagas_total, sistemas(nome), sistema_outro, mestre_id, profiles!mesas_mestre_id_fkey(nome_exibicao, avatar_url, username), vagas_preenchidas, banner_url, jogadores_aprovados, evento_id, eventos(slug, titulo), link_externo",
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!mesa) return null;

  const { data: perguntas } = await supabase
    .from("mesa_perguntas")
    .select("id, enunciado, tipo, opcoes, obrigatoria, ordem")
    .eq("mesa_id", mesa.id)
    .order("ordem");

  const user = await usuarioDaSessao();

  const mesaTyped = mesa as unknown as MesaDetalhe;

  let inscricao: { id: string; status: string } | null = null;
  let idadeInsuficiente = false;
  let ingressoEventoAprovado = false;
  if (user) {
    const [{ data: inscricaoData }, idadeDoUsuario, { data: ingressoData }] = await Promise.all([
      supabase
        .from("inscricoes")
        .select("id, status")
        .eq("mesa_id", mesa.id)
        .eq("usuario_id", user.id)
        .maybeSingle(),
      // Idade pela função, não pela coluna (migration 20261115210000).
      minhaIdade(supabase),
      mesaTyped.evento_id
        ? supabase
            .from("evento_ingressos")
            .select("status")
            .eq("evento_id", mesaTyped.evento_id)
            .eq("usuario_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    inscricao = inscricaoData;
    ingressoEventoAprovado = ingressoData?.status === "aprovado";

    const limite = limiteIdadeClassificacao(mesa.classificacao);
    // Falha fechado: sem idade confirmada, trata como menor.
    const idade = idadeDoUsuario ?? -1;
    idadeInsuficiente = limite > 0 && idade < limite;
  }

  const ehMestre = Boolean(user && user.id === mesaTyped.mestre_id);

  /*
   * Quantas candidaturas esperam decisão — só pro dono da mesa.
   *
   * A consulta só roda pra ele: pra qualquer outra pessoa é informação que
   * não é dela, e a RLS recusaria de todo jeito. O número existe porque,
   * sem ele, o mestre não tem como saber que tem gente esperando a não ser
   * pela notificação — que é efêmera. Marcou como lida, acabou a porta.
   */
  let candidaturasPendentes = 0;
  if (ehMestre) {
    const { data: inscricoesDaMesa, error } = await supabase
      .from("inscricoes")
      .select("status")
      .eq("mesa_id", mesa.id);
    // Erro aqui não derruba a página: o mestre perde o contador, não a mesa.
    if (error) console.error("[mesa] erro ao contar candidaturas:", error.message);
    candidaturasPendentes = contarPendentes(inscricoesDaMesa);
  }

  return {
    mesa: mesaTyped,
    perguntas: perguntas ?? [],
    logado: Boolean(user),
    inscricao,
    idadeInsuficiente,
    ehMestre,
    candidaturasPendentes,
    ingressoEventoAprovado,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resultado = await buscarMesa(slug);
  if (!resultado) return { title: "Mesa não encontrada — Quinto Dado" };

  const { mesa } = resultado;
  const sistema = mesa.sistema_outro || mesa.sistemas?.nome;
  const title = `${mesa.titulo} — Quinto Dado`;
  const description = sistema ? `${mesa.sinopse} Sistema: ${sistema}.` : mesa.sinopse;
  const imagem = mesa.banner_url
    ? [{ url: mesa.banner_url, width: 1200, height: 514 }]
    : [{ url: bannerOg.src, width: bannerOg.width, height: bannerOg.height }];

  return {
    title,
    description,
    alternates: { canonical: `/mesas/${slug}` },
    openGraph: { title, description, locale, type: "website", images: imagem },
    twitter: { card: "summary_large_image", title, description, images: imagem.map((i) => i.url) },
  };
}

export default async function MesaDetalhePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Mesas");
  const tPainel = await getTranslations("Painel");

  const resultado = await buscarMesa(slug);
  if (!resultado) notFound();
  const { mesa, perguntas, logado, inscricao, idadeInsuficiente, ehMestre, candidaturasPendentes, ingressoEventoAprovado } =
    resultado;

  const dataFormatada = new Date(`${mesa.data_inicio}T${mesa.horario_inicio}`).toLocaleDateString(
    "pt-BR",
    { day: "2-digit", month: "long", year: "numeric" },
  );

  const fimPrevisto = dataFimPrevista(mesa);

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: mesa.titulo,
    description: mesa.sinopse,
    startDate: `${mesa.data_inicio}T${mesa.horario_inicio}`,
    endDate: `${mesa.data_inicio}T${mesa.horario_fim}`,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode:
      mesa.modalidade === "online"
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
    location:
      mesa.modalidade === "online"
        ? { "@type": "VirtualLocation", url: `${site}/mesas/${slug}` }
        : {
            // Sem inventar cidade: antes caía em "Belo Horizonte" quando o
            // campo vinha vazio, o que com cinco cidades atendidas viraria
            // informação errada no resultado de busca.
            "@type": "Place",
            name: mesa.cidade_uf ?? "Local combinado com a mesa",
            ...(mesa.cidade_uf ? { address: mesa.cidade_uf } : {}),
          },
    image: mesa.banner_url ? [mesa.banner_url] : [`${site}${bannerOg.src}`],
    // Quem mestra a mesa, não o dono do site: desde que outros mestres
    // publicam aqui, cravar "Mestre Quintão" atribuía a ele mesa que não é
    // dele — e isso ia parar no resultado de busca.
    organizer: {
      "@type": "Person",
      name: mesa.profiles?.nome_exibicao ?? "Quinto Dado",
      url: site,
    },
    offers: {
      "@type": "Offer",
      price: (mesa.preco_centavos / 100).toFixed(2),
      priceCurrency: "BRL",
      availability:
        mesa.vagas_preenchidas < mesa.vagas_total
          ? "https://schema.org/InStock"
          : "https://schema.org/SoldOut",
      url: `${site}/mesas/${slug}`,
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("breadcrumbInicio"), item: site },
      { "@type": "ListItem", position: 2, name: t("breadcrumbMesas"), item: `${site}/mesas` },
      { "@type": "ListItem", position: 3, name: mesa.titulo, item: `${site}/mesas/${slug}` },
    ],
  };

  const vagasLivres = Math.max(0, mesa.vagas_total - mesa.vagas_preenchidas);
  const lotada = vagasLivres === 0;
  const diaSemana = new Date(`${mesa.data_inicio}T00:00:00`).toLocaleDateString("pt-BR", { weekday: "long" });
  const preco = mesa.preco_centavos === 0 ? t("gratuita") : formatBRL(mesa.preco_centavos);
  const jogadores = mesa.jogadores_aprovados ?? [];

  // A ação principal da página, decidida uma vez e usada no cartão de resumo
  // e na barra fixa do celular. `null` = não há o que fazer (só mostra o status).
  const podeCandidatar =
    logado && !ehMestre && !inscricao && !idadeInsuficiente && !(mesa.eventos && !ingressoEventoAprovado) && !lotada;
  // Mesa vendida fora do site (MesaQuest): o botão leva pra lá, e o
  // formulário de candidatura some — a vaga não se resolve aqui.
  const siteExterno = mesa.link_externo ? nomeDoSite(mesa.link_externo) : null;
  const acaoPrincipal = mesa.link_externo ? (
    <a
      href={mesa.link_externo}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant: "marca", size: "lg", className: "w-full" })}
    >
      <ExternalLink className="size-4" aria-hidden />
      {siteExterno ? t("garantirVagaEm", { site: siteExterno }) : t("garantirVaga")}
    </a>
  ) : ehMestre ? (
    /*
     * O dono da mesa não tinha ação nenhuma aqui — `ehMestre` caía em
     * `null`, e esta é a página pra onde ele vai naturalmente quando quer
     * mexer na própria mesa. O caminho pras candidaturas existia só em
     * `/conta`, atrás do menu do avatar, e na prática o mestre só chegava
     * nelas pela notificação. Notificação é efêmera: marcou como lida, a
     * candidatura ficou sem porta.
     */
    <Link
      href={`/mesas/candidaturas/${mesa.id}`}
      className={buttonVariants({ variant: "marca", size: "lg", className: "w-full" })}
    >
      <Inbox className="size-4" aria-hidden />
      {candidaturasPendentes > 0
        ? t("verCandidaturasPendentes", { n: candidaturasPendentes })
        : t("verCandidaturas")}
    </Link>
  ) : !logado ? (
    <Link
      href={{ pathname: "/entrar", query: { next: `/mesas/${slug}` } }}
      className={buttonVariants({ variant: "marca", size: "lg", className: "w-full" })}
    >
      <LogIn className="size-4" aria-hidden />
      {t("entrarPraCandidatar")}
    </Link>
  ) : podeCandidatar ? (
    <a href="#candidatura" className={buttonVariants({ variant: "marca", size: "lg", className: "w-full" })}>
      <UserPlus className="size-4" aria-hidden />
      {t("candidatar")}
    </a>
  ) : null;
  // O painel é de leitura aberta a quem tem conta: se a pessoa está logada e
  // esta página abriu, ela pode entrar. Escrever lá dentro continua sendo só
  // do mestre e de quem tem candidatura aprovada.
  const podeAbrirPainel = logado;
  const statusResumo = ehMestre
    ? t("voceMestra")
    : inscricao?.status === "aprovado"
      ? t("confirmadoNaMesa")
      : inscricao
        ? t("candidaturaEnviada")
        : null;

  return (
    <article className={acaoPrincipal ? "pb-24 sm:pb-0" : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd) }} />

      {/* A capa sangra de borda a borda e o título fica em cima dela. Sem
          banner entra o fundo gerado por slug, então toda mesa tem capa —
          antes, mesa sem arte abria com o título solto no escuro. */}
      <section className={`${HEROI_SOB_CABECALHO} textura-grao relative isolate flex min-h-[22rem] items-end overflow-hidden sm:min-h-[27rem]`}>
        <div aria-hidden className="absolute inset-0 -z-20">
          {mesa.banner_url ? (
            <Image src={mesa.banner_url} alt="" fill className="object-cover" sizes="100vw" priority />
          ) : (
            <FundoSemImagem chave={slug} />
          )}
        </div>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/75 to-background/25"
        />

        <Container className="pb-10 pt-20 sm:pb-12">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground hover:underline">
              {t("breadcrumbInicio")}
            </Link>
            <span aria-hidden>/</span>
            <Link href="/mesas" className="hover:text-foreground hover:underline">
              {t("breadcrumbMesas")}
            </Link>
            <span aria-hidden>/</span>
            <span className="truncate text-foreground/80">{mesa.titulo}</span>
          </nav>

          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Selo>{mesa.sistema_outro || mesa.sistemas?.nome || "—"}</Selo>
              <Selo tom="neutro">{TIPO_MESA_LABEL[mesa.tipo] ?? mesa.tipo}</Selo>
              {mesa.eventos && (
                <Link href={`/eventos/${mesa.eventos.slug}`} className="hover:underline">
                  <Selo tom="solido" icone={CalendarDays}>
                    {t("mesaDoEvento", { evento: mesa.eventos.titulo })}
                  </Selo>
                </Link>
              )}
            </div>
            <ShareButton titulo={mesa.titulo} url={`${site}/mesas/${slug}`} />
          </div>

          <h1 className="titulo-display titulo-pagina mt-4">{mesa.titulo}</h1>
          {mesa.profiles?.nome_exibicao && (
            /* O nome leva ao perfil de quem mestra: é daqui que a pessoa
               descobre as outras mesas dele. Perfil fechado não chega aqui —
               a policy não devolve a linha, e sem `profiles` o bloco some. */
            <Link
              href={`/u/${mesa.profiles.username}`}
              className="mt-4 inline-flex items-center gap-2.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              {mesa.profiles.avatar_url ? (
                <Image
                  src={mesa.profiles.avatar_url}
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-full object-cover ring-1 ring-border"
                />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-full bg-marca text-sm font-bold">
                  {iniciais(mesa.profiles.nome_exibicao)}
                </span>
              )}
              <span className="hover:underline">
                {t("mestradoPor", { nome: mesa.profiles.nome_exibicao })}
              </span>
            </Link>
          )}
        </Container>
      </section>

      <Container className="pb-12 pt-10 sm:pb-16">

        {/* Resumo: o que decide a candidatura, com a ação principal ao lado. */}
        <section className="relative overflow-hidden rounded-2xl painel-alto p-5 ring-1 ring-primary/20 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="rotulo-caps text-muted-foreground">{t("preco")}</p>
              <p className="titulo-display mt-1 text-4xl text-primary sm:text-5xl">{preco}</p>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <Calendar className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="first-letter:uppercase">
                    {diaSemana}, {dataFormatada}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="size-4 shrink-0 text-primary" aria-hidden />
                  {mesa.horario_inicio.slice(0, 5)}–{mesa.horario_fim.slice(0, 5)}
                </li>
                <li className="flex items-center gap-2">
                  {mesa.modalidade === "online" ? (
                    <Globe className="size-4 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                  )}
                  {MODALIDADE_LABEL[mesa.modalidade]}
                  {mesa.modalidade === "presencial" && mesa.cidade_uf ? ` · ${mesa.cidade_uf}` : ""}
                </li>
                <li className="flex items-center gap-2">
                  <Repeat className="size-4 shrink-0 text-primary" aria-hidden />
                  {FREQUENCIA_LABEL[mesa.frequencia] ?? mesa.frequencia}
                  {mesa.qtd_sessoes ? ` · ${t("sessoes", { n: mesa.qtd_sessoes })}` : ""}
                </li>
              </ul>

              <div className="mt-5">
                <CadeirasVagas
                  total={mesa.vagas_total}
                  preenchidas={mesa.vagas_preenchidas}
                  jogadores={jogadores}
                  tamanho="md"
                />
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("vagasPreenchidas", { preenchidas: mesa.vagas_preenchidas, total: mesa.vagas_total })} ·{" "}
                  <span className={lotada ? "" : "font-medium text-foreground"}>{t("vagasRestantes", { n: vagasLivres })}</span>
                </p>
              </div>
            </div>

            {(acaoPrincipal || statusResumo || podeAbrirPainel) && (
              <div className="space-y-2 sm:w-64 sm:shrink-0">
                {acaoPrincipal}
                {statusResumo && (
                  <p className="flex items-center justify-center gap-2 rounded-full bg-primary/10 px-4 py-2.5 text-center text-sm font-medium text-primary">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    {statusResumo}
                  </p>
                )}
                {podeAbrirPainel && (
                  <Link
                    href={`/mesas/${slug}/painel`}
                    className={buttonVariants({
                      variant: acaoPrincipal ? "outline" : "marca",
                      size: "lg",
                      className: "w-full rounded-full",
                    })}
                  >
                    <BookOpen className="size-4" aria-hidden />
                    {tPainel("abrirPainel")}
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>

        <div className="mt-4">
          <SinopseExpansivel texto={mesa.sinopse} />
        </div>

        <section className="mt-10">
          <h2 className="titulo-display titulo-secao">{t("detalhes")}</h2>
          {/* Três fichas em vez de uma caixa cinza com texto miúdo: era o
              bloco mais apagado da página e carrega o que define se a mesa
              serve pra quem está lendo. */}
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                rotulo: t("encerramento"),
                Icone: CalendarDays,
                valor:
                  mesa.tipo === "campanha"
                    ? t("campanhaAberta")
                    : fimPrevisto
                      ? t("porVoltaDe", { data: new Date(`${fimPrevisto}T00:00:00`).toLocaleDateString("pt-BR") })
                      : "—",
              },
              { rotulo: t("classificacao"), Icone: ShieldCheck, valor: CLASSIFICACAO_LABEL[mesa.classificacao] },
              { rotulo: t("nivel"), Icone: Sparkles, valor: NIVEL_LABEL[mesa.nivel_experiencia] },
            ].map((ficha) => (
              <div key={ficha.rotulo} className="rounded-2xl painel p-5">
                <ficha.Icone className="size-6 text-primary" aria-hidden />
                <dt className="rotulo-caps mt-3 text-muted-foreground">{ficha.rotulo}</dt>
                <dd className="titulo-display titulo-bloco mt-1">{ficha.valor}</dd>
              </div>
            ))}
          </dl>
        </section>

        {mesa.link_externo && (
          <p className="mt-6 text-sm text-muted-foreground">{t("vagaForaDoSite")}</p>
        )}

        {!mesa.link_externo && !ehMestre && logado && (
          <section id="candidatura" className="mt-10 scroll-mt-24">
            <h2 className="titulo-display titulo-secao">{t("candidatar")}</h2>

            {inscricao?.status === "aprovado" ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/60 p-5 text-sm">
                <p>{t("confirmadoNaMesa")}</p>
                <SairDaMesaButton inscricaoId={inscricao.id} slug={slug} />
              </div>
            ) : inscricao ? (
              <p className="mt-4 rounded-2xl border border-border bg-card/60 p-5 text-sm">{t("jaCandidatado")}</p>
            ) : idadeInsuficiente ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                {t("idadeInsuficiente", { classificacao: CLASSIFICACAO_LABEL[mesa.classificacao] })}
              </p>
            ) : mesa.eventos && !ingressoEventoAprovado ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                <p className="max-w-lg">{t("precisaIngresso", { evento: mesa.eventos.titulo })}</p>
                <Link href={`/eventos/${mesa.eventos.slug}#ingressos`} className={buttonVariants({ variant: "marca" })}>
                  <Ticket className="size-4" aria-hidden />
                  {t("verIngressos")}
                </Link>
              </div>
            ) : lotada ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                {t("mesaLotada")}
              </p>
            ) : (
              <div className="mt-4">
                <CandidaturaForm mesaId={mesa.id} slug={slug} perguntas={perguntas} />
              </div>
            )}
          </section>
        )}
      </Container>

      {acaoPrincipal && <BarraAcaoMovel rotulo={preco} acao={acaoPrincipal} />}
    </article>
  );
}
