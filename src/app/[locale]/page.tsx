import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookOpen, Dices, MessageCircle, ArrowRight, ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { SITE_LINKS } from "@/lib/site-links";
import { Reveal } from "@/components/site/reveal";
import { Container } from "@/components/site/container";
import { GradeAdaptavel } from "@/components/site/grade-adaptavel";
import { MesaCard, type MesaCardData } from "@/components/site/mesa-card";
import { minhasInscricoes } from "@/lib/mesas/minhas-inscricoes";
import { lotadasPorUltimo, mesaLotada } from "@/lib/mesas/vagas";
import { listaDeCidades } from "@/lib/mesas/cidades";
import { SuplementoCard } from "@/components/site/suplemento-card";
import { Carrossel } from "@/components/site/carrossel";
import { NumeroAnimado } from "@/components/site/numero-animado";
import { D20MarcaDagua } from "@/components/site/d20-marca-dagua";
import { EventoCard, type EventoCardData } from "@/components/site/evento-card";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { listarSuplementos } from "@/lib/suplementos/publico";
import { jsonLdSeguro } from "@/lib/json-ld";
import mestreQuintao from "@/assets/brand/mestre-quintao.webp";
import grupoJogandoRpg from "@/assets/brand/grupo-jogando-rpg.jpg";
import { LuzQueSegue } from "@/components/site/luz-que-segue";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${site}/#pessoa`,
      name: "Mestre Quintão",
      alternateName: "Quinto Dado",
      description:
        "Criador e mestre de RPG brasileiro. Mesas de Ordem Paranormal, Tormenta 20, Vaesen, Fabula Ultima e Daggerheart, além de material autoral gratuito.",
      url: site,
      image: `${site}${mestreQuintao.src}`,
      sameAs: [SITE_LINKS.instagram, SITE_LINKS.mesaquest].filter(Boolean),
    },
    {
      "@type": "WebSite",
      "@id": `${site}/#site`,
      name: "Quinto Dado",
      url: site,
      inLanguage: "pt-BR",
      publisher: { "@id": `${site}/#pessoa` },
    },
  ],
};

/** Quantas mesas a home mostra na vitrine. */
const MESAS_NA_HOME = 3;
/** E quantas ela olha antes de escolher essas três (ver comentário na query). */
const MESAS_CONSIDERADAS_NA_HOME = 24;

async function buscarMesasAbertas(): Promise<MesaCardData[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mesas")
    .select(
      "id, slug, titulo, sinopse, tipo, modalidade, cidade_uf, classificacao, nivel_experiencia, preco_centavos, frequencia, qtd_sessoes, data_inicio, horario_inicio, horario_fim, vagas_total, min_jogadores, banner_url, link_externo, sistemas(nome, slug), sistema_outro, vagas_preenchidas, jogadores_aprovados, eventos(titulo), profiles!mesas_mestre_id_fkey(nome_exibicao, avatar_url)",
    )
    .in("status", ["publicada", "confirmada", "em_andamento"])
    .order("data_inicio", { ascending: true })
    // Busca mais do que as 3 que vão aparecer: "lotada por último" é decidido
    // aqui no servidor, e cortar em 3 antes de ordenar encheria a home de
    // mesa cheia só porque a data dela é mais próxima. O teto existe pra home
    // não carregar o catálogo inteiro quando houver muita mesa aberta.
    .limit(MESAS_CONSIDERADAS_NA_HOME);

  if (error) {
    console.error("[home] erro ao buscar mesas abertas:", error.message);
    return [];
  }

  return lotadasPorUltimo((data ?? []) as unknown as MesaCardData[]).slice(0, MESAS_NA_HOME);
}

type EventoNoticia = EventoCardData & { criado_em: string };

/** Suplemento publicado há até tantos dias entra no carrossel de notícias como novidade. */
const DIAS_SUPLEMENTO_NOVO = 30;

async function buscarEventosAbertos(): Promise<EventoNoticia[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("eventos")
    .select("slug, titulo, subtitulo, cidade_uf, data_inicio, banner_url, criado_em, evento_ingresso_tipos(preco_centavos)")
    .eq("status", "publicado")
    .order("data_inicio", { ascending: true })
    .limit(6);

  if (error) {
    console.error("[home] erro ao buscar eventos:", error.message);
    return [];
  }

  return (data ?? []) as unknown as EventoNoticia[];
}

async function contarConteudo() {
  if (!isSupabaseConfigured()) return { mesas: 0, suplementos: 0, tabelas: 0 };
  const supabase = await createClient();
  const [{ data: mesasAbertas }, { count: suplementos }, { count: tabelas }] = await Promise.all([
    // Conta mesa com vaga, não mesa publicada: o herói diz "N mesas abertas",
    // e anunciar como aberta uma mesa lotada é promessa que a pessoa descobre
    // quebrada no clique seguinte. `vagas_preenchidas` é função do banco, não
    // dá pra comparar com `vagas_total` no filtro — então conta aqui.
    supabase
      .from("mesas")
      .select("id, vagas_total, vagas_preenchidas")
      .in("status", ["publicada", "confirmada", "em_andamento"]),
    supabase.from("suplementos").select("id", { count: "exact", head: true }).eq("publicado", true).eq("gratuito", true),
    // `!inner` pra só contar tabela que está mesmo no ar: a contagem aparece
    // no herói e não pode incluir rascunho.
    supabase
      .from("tabelas_aleatorias")
      .select("id, suplementos!inner(publicado, gratuito)", { count: "exact", head: true })
      .eq("suplementos.publicado", true)
      .eq("suplementos.gratuito", true),
  ]);
  const comVaga = (mesasAbertas ?? []).filter(
    (m: { vagas_total: number; vagas_preenchidas: number }) => !mesaLotada(m),
  ).length;

  return { mesas: comVaga, suplementos: suplementos ?? 0, tabelas: tabelas ?? 0 };
}

/** Cabeçalho de seção da home: título, subtítulo e "ver todos" (no celular o link desce pro fim da seção). */
/**
 * Respiro de cada seção.
 *
 * Toda seção da home tinha `py-20` — 80px em cima e embaixo, sempre, com um
 * fio de 1px igual separando. Rolar a página era ouvir um metrônomo: cinco
 * blocos de altura parecida, mesma moldura, mesmo cabeçalho. Era essa
 * uniformidade, mais que a falta de efeito, que fazia o site parecer
 * template.
 *
 * Agora o ritmo varia de propósito. `amplo` abre espaço antes do conteúdo
 * mais importante; `justo` comprime o que é continuação do bloco anterior.
 */
const RESPIRO = {
  amplo: "py-24 sm:py-36",
  padrao: "py-20 sm:py-28",
  justo: "pb-20 pt-10 sm:pb-28 sm:pt-12",
} as const;

function SecaoHome({
  titulo,
  subtitulo,
  verTodos,
  fundo = false,
  respiro = "padrao",
  sangra = false,
  children,
}: {
  titulo: string;
  subtitulo: string;
  verTodos: { href: string; texto: string };
  /** true = seção sobre painel, pra alternar com as de fundo preto. */
  fundo?: boolean;
  respiro?: keyof typeof RESPIRO;
  /** Conteúdo sai da caixa e corre até a borda da tela. */
  sangra?: boolean;
  children: React.ReactNode;
}) {
  const link = (classe: string) => (
    <Link href={verTodos.href} className={`items-center gap-1 text-sm font-medium text-primary hover:underline ${classe}`}>
      {verTodos.texto}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
  return (
    // `fundo` alterna entre o preto do site e um painel um degrau acima:
    // é o que dá ritmo à rolagem, em vez de tudo chapado igual.
    // O fio de 1px entre TODAS as seções saiu: ele desenhava a grade e
    // denunciava que os blocos eram iguais. Quem separa agora é a troca de
    // superfície e o espaço — a seção sobre painel ganha borda porque ali a
    // mudança de fundo precisa de um limite nítido.
    <Reveal
      className={`revelar-filhos relative ${RESPIRO[respiro]} ${
        fundo ? "textura-grao border-y border-border/50 bg-superficie" : ""
      }`}
    >
      <Container className="relative">
        {/* O cabeçalho ocupa uma coluna, não a largura toda: com o container
            alargado, um subtítulo esticado de ponta a ponta ficava com linha
            longa demais pro olho voltar. */}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl">
            <h2 className="titulo-display titulo-secao">{titulo}</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">{subtitulo}</p>
          </div>
          {link("hidden shrink-0 sm:inline-flex")}
        </div>
        {!sangra && <div className="mt-10 sm:mt-12">{children}</div>}
        {link(`${sangra ? "mt-10" : "mt-8"} flex justify-center sm:hidden`)}
      </Container>
      {/* Fora do Container de propósito: a trilha começa alinhada ao título
          e corre até sair pela direita. É o que diz "tem mais" sem precisar
          de seta nem de texto. */}
      {sangra && <div className="mt-10 sm:mt-12">{children}</div>}
    </Reveal>
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, mesasAbertas, eventosAbertos, todosSuplementos, contagem] = await Promise.all([
    getTranslations("Home"),
    buscarMesasAbertas(),
    buscarEventosAbertos(),
    listarSuplementos(),
    contarConteudo(),
  ]);
  // Na home só o que está no ar — o admin não vê rascunho misturado aqui.
  const publicados = todosSuplementos.filter((s) => s.publicado);
  const situacoes = await minhasInscricoes(mesasAbertas.map((m) => m.id ?? ""));

  // Notícias: eventos abertos + até 3 suplementos publicados recentemente, do
  // mais novo pro mais antigo (evento conta pela data em que foi criado). Os
  // suplementos que entram aqui saem de "Últimos suplementos", logo abaixo,
  // pra mesma capa não aparecer duas vezes seguidas.
  const limiteNovidade = Date.now() - DIAS_SUPLEMENTO_NOVO * 86_400_000;
  const suplementosNovos = publicados
    .filter((s) => s.publicado_em && new Date(s.publicado_em).getTime() >= limiteNovidade)
    .slice(0, 3);
  const suplementos = publicados.filter((s) => !suplementosNovos.includes(s)).slice(0, 6);
  const noticias = [
    ...eventosAbertos.map((e) => ({ tipo: "evento" as const, chave: `evento-${e.slug}`, data: e.criado_em, evento: e })),
    ...suplementosNovos.map((s) => ({
      tipo: "suplemento" as const,
      chave: `suplemento-${s.slug}`,
      data: s.publicado_em!,
      suplemento: s,
    })),
  ].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  const renderNoticia = (n: (typeof noticias)[number], destaque: boolean) =>
    n.tipo === "evento" ? (
      <EventoCard evento={n.evento} destaque={destaque} />
    ) : (
      <SuplementoCard suplemento={n.suplemento} destaque={destaque} noticia />
    );
  // A FAQ vem por `t.raw` (é uma lista), então o ICU não interpola sozinho.
  // A lista de cidades entra aqui pra ninguém precisar reescrever a resposta
  // quando uma cidade nova for atendida.
  const perguntasFaq = (t.raw("faq.perguntas") as { pergunta: string; resposta: string }[]).map(
    (item) => ({ ...item, resposta: item.resposta.replace("{cidades}", listaDeCidades()) }),
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />

      {/*
        Herói editorial, ancorado embaixo.
        Era uma pilha centralizada — eyebrow, título, parágrafo, dois botões,
        números — que é o layout mais comum da internet. Agora o conteúdo
        mora numa coluna à esquerda e a foto fica com o resto da tela de
        verdade, em vez de morrer atrás de um degradê radial.
      */}
      <section className="textura-grao relative isolate flex min-h-[86svh] items-end overflow-hidden">
        {/*
          A foto passou de 60% pra inteira. Quem segura o contraste agora é um
          degradê DIRECIONAL: pesado à esquerda, onde mora o texto, e aberto à
          direita, onde a cena aparece. O radial de antes escurecia tudo por
          igual e apagava a foto junto com o problema.
        */}
        <Image
          src={grupoJogandoRpg}
          alt=""
          fill
          priority
          placeholder="blur"
          className="parallax-heroi -z-20 object-cover"
          sizes="100vw"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,var(--qd-fundo)_14%,color-mix(in_oklch,var(--qd-fundo)_78%,transparent)_48%,color-mix(in_oklch,var(--qd-fundo)_30%,transparent)_86%)]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-background via-background/70 to-transparent"
        />
        {/*
          O gradiente da marca vira LUZ atrás do título, não tinta dentro
          dele — e essa luz segue o ponteiro, com atraso. É a única coisa da
          página que responde ao mouse em escala de cena.
        */}
        <LuzQueSegue />

        {/*
          O d20 em tamanho de OBJETO, não de marca-d'água. O site é sobre
          rolar dado e o dado só existia a 5% num canto. Aqui ele é presença,
          e gira devagar conforme a página rola.
        */}
        <D20MarcaDagua // Roxo, não âmbar: na paleta "luz de mesa" o d20 é SOMBRA — o
          // objeto que a luz encontra, não a fonte dela. Em âmbar ele
          // competia com o abajur e a cena virava laranja chapada.
          className="d20-heroi pointer-events-none absolute -right-10 top-[6%] -z-10 size-[22rem] text-secondary/35 sm:right-[6%] sm:size-[30rem]" />

        <Container className="pb-16 pt-32 sm:pb-20 sm:pt-36">
          <div className="max-w-3xl">
            {/*
              O eyebrow entrou PRA DENTRO do h1. Antes o h1 era só "Quinto
              Dado" — o maior texto do site não dizia o que o site é, e quem
              dizia era um parágrafo menor. Agora o h1 lê "RPG de mesa online
              e presencial / Quinto Dado": a palavra-chave está no título e a
              marca continua sendo o que o olho pega primeiro.
            */}
            <h1>
              <span
                className="heroi-entra rotulo-caps block text-foreground/75"
                style={{ "--heroi-dist": "8px", "--heroi-dur": "480ms" } as React.CSSProperties}
              >
                {t("hero.eyebrow")}
              </span>
              <span className="heroi-revela titulo-display titulo-hero mt-4 block pb-[0.1em] drop-shadow-[0_6px_40px_rgba(11,11,20,0.85)]">
                {t("hero.titulo")}
              </span>
            </h1>

            <p
              className="heroi-entra mt-6 max-w-xl text-lg text-foreground/80 sm:text-xl"
              style={{ "--heroi-atraso": "90ms", "--heroi-dist": "10px" } as React.CSSProperties}
            >
              {t("hero.subtitulo")}
            </p>

            <div
              className="heroi-entra mt-8 flex flex-col gap-3 sm:flex-row"
              style={{ "--heroi-atraso": "160ms", "--heroi-dist": "8px" } as React.CSSProperties}
            >
              <a
                href={SITE_LINKS.whatsappComunidade}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "marca", size: "lg", className: "w-full sm:w-auto" })}
              >
                <MessageCircle className="size-4" aria-hidden />
                {t("hero.ctaComunidade")}
              </a>
              {/* A segunda ação deixa de ser um bloco da mesma largura: duas
                  barras empilhadas no celular pesam igual e nenhuma lidera.
                  Aqui ela é um link com seta — lê como caminho, não como
                  botão concorrente. */}
              <Link
                href="/mesas"
                className="group inline-flex items-center justify-center gap-2 px-1 py-3 text-base font-medium text-foreground/80 transition-colors duration-[--dur-toque] ease-[--ease-suave] hover:text-foreground sm:px-3"
              >
                {t("hero.ctaMesas")}
                <ArrowRight
                  className="size-4 transition-transform duration-[--dur-toque] ease-[--ease-suave] group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </div>

            {/* Os números acompanham a coluna em vez de ficarem centralizados
                sozinhos. `items-stretch` + altura cheia nas células resolve o
                desalinho do celular, onde "suplementos gratuitos" quebra em
                duas linhas e as outras duas ficavam curtas. */}
            <ul
              className="heroi-entra mt-12 grid max-w-lg grid-cols-3 items-stretch divide-x divide-border/40 overflow-hidden rounded-2xl border border-border/50 bg-background/40 backdrop-blur-md"
              style={{ "--heroi-atraso": "220ms", "--heroi-dist": "8px" } as React.CSSProperties}
            >
            {[
              { href: "/mesas", Icone: Dices, n: contagem.mesas, rotulo: t("hero.statMesas", { n: contagem.mesas }) },
              {
                href: "/suplementos",
                Icone: BookOpen,
                n: contagem.suplementos,
                rotulo: t("hero.statSuplementos", { n: contagem.suplementos }),
              },
              {
                href: "/suplementos",
                Icone: Dices,
                n: contagem.tabelas,
                rotulo: t("hero.statTabelas", { n: contagem.tabelas }),
              },
            ].map((stat, i) => (
              <li key={i}>
                <Link
                  href={stat.href}
                  className="group flex h-full flex-col items-center gap-0.5 px-2 py-4 transition-colors hover:bg-foreground/5"
                >
                  <stat.Icone className="size-4 text-primary transition-transform duration-300 group-hover:scale-110" aria-hidden />
                  <span className="titulo-display mt-1 text-3xl text-primary sm:text-4xl">
                    <NumeroAnimado valor={stat.n} />
                  </span>
                  {/* O rótulo já traz o número por causa do plural; aqui só
                      interessa a palavra, então o número sai do texto. */}
                  <span className="text-xs leading-tight text-muted-foreground">
                    {stat.rotulo.replace(/^\d+\s*/, "")}
                  </span>
                </Link>
              </li>
            ))}
            </ul>
          </div>
        </Container>

        {/* Ornamento, pelo papel que tem: só aparece, sem deslocamento, e por
            último. A seta deixou de pular — repetição eterna no canto da tela
            é ruído, e o degradê do fim do herói já diz que tem mais embaixo. */}
        <p
          className="heroi-entra rotulo-caps absolute inset-x-0 bottom-6 flex flex-col items-center gap-1.5 text-foreground/40"
          style={{ "--heroi-atraso": "320ms", "--heroi-dist": "0px", "--heroi-dur": "500ms" } as React.CSSProperties}
        >
          {t("hero.rolar")}
          <ChevronDown className="size-4" aria-hidden />
        </p>
      </section>

      {noticias.length > 0 && (
        <SecaoHome
          titulo={t("eventos.titulo")}
          subtitulo={t("eventos.subtitulo")}
          verTodos={{ href: "/eventos", texto: t("eventos.verTodos") }}
          respiro="amplo"
        >
          {noticias.length <= 3 ? (
            <GradeAdaptavel itens={noticias} chave={(n) => n.chave} render={renderNoticia} className="grade-deslocada" />
          ) : (
            <>
              {/* O item mais novo abre a seção em destaque, largo; o resto
                  segue na trilha. Antes todos tinham o mesmo peso e nada
                  dizia o que era novidade de verdade. */}
              <div className="mb-4">{renderNoticia(noticias[0], true)}</div>
              <Carrossel
                itens={noticias.slice(1).map((n) => ({ chave: n.chave, conteudo: renderNoticia(n, false) }))}
              />
            </>
          )}
        </SecaoHome>
      )}

      {suplementos.length > 0 && (
        <SecaoHome
          titulo={t("suplementosRecentes.titulo")}
          subtitulo={t("suplementosRecentes.subtitulo")}
          verTodos={{ href: "/suplementos", texto: t("suplementosRecentes.verTodos") }}
          fundo
          respiro="justo"
          sangra
        >
          <ul className="sangria-alinhada trilha-sem-barra flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2">
            {suplementos.map((s) => (
              <li key={s.slug} className="w-[17rem] shrink-0 snap-start sm:w-[20rem]">
                <SuplementoCard suplemento={s} />
              </li>
            ))}
          </ul>
        </SecaoHome>
      )}

      {mesasAbertas.length > 0 && (
        <SecaoHome
          titulo={t("mesasAbertas.titulo")}
          subtitulo={t("mesasAbertas.subtitulo")}
          verTodos={{ href: "/mesas", texto: t("mesasAbertas.verTodas") }}
          respiro="amplo"
        >
          <GradeAdaptavel
            itens={mesasAbertas}
            chave={(m) => m.slug}
            variante="lista"
            render={(mesa) => <MesaCard mesa={mesa} situacao={mesa.id ? situacoes.get(mesa.id) : undefined} />}
          />
        </SecaoHome>
      )}

      {/* FAQ — também vira dado estruturado FAQPage logo abaixo */}
      <Reveal className="relative py-20 sm:py-28">
        <Container>
          {/*
            O FAQ era um painel com borda e um acordeão de linhas iguais
            dentro — a forma mais genérica que existe pra isso. Virou lista
            editorial: o título fica fixo na coluna da esquerda enquanto as
            perguntas passam, e cada pergunta é um número grande com uma
            régua, sem caixa em volta. A caixa não estava dizendo nada.
          */}
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.6fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="titulo-display titulo-secao">{t("faq.titulo")}</h2>
            </div>

            <div>
              {perguntasFaq.map((item, i) => (
                <details
                  key={item.pergunta}
                  className="group border-t border-border/60 py-5 last:border-b"
                >
                  <summary className="flex cursor-pointer list-none items-start gap-5 marker:content-none">
                    {/* Número grande em tabular, não selo redondo: dá a
                        cara de índice de revista e some com o "chip". */}
                    <span className="titulo-display mt-0.5 w-9 shrink-0 text-xl tabular-nums text-muted-foreground transition-colors duration-200 ease-[--ease-suave] group-open:text-primary">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 font-heading text-lg font-bold leading-snug transition-colors duration-200 ease-[--ease-suave] group-hover:text-primary group-open:text-primary">
                      {item.pergunta}
                    </span>
                    <ChevronDown
                      className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[--ease-suave] group-open:rotate-180 group-open:text-primary"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-3 max-w-[62ch] pl-14 text-foreground/70 motion-safe:animate-[resposta-abre_240ms_var(--ease-suave)]">
                    {item.resposta}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </Reveal>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdSeguro({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: perguntasFaq.map((item) => ({
              "@type": "Question",
              name: item.pergunta,
              acceptedAnswer: { "@type": "Answer", text: item.resposta },
            })),
          }),
        }}
      />

      {/*
        Comunidade — o fechamento da página.

        Era uma pilha centralizada: ícone redondo, título, parágrafo, botão.
        Ou seja, exatamente o mesmo desenho do herói. A home abria e fechava
        com a mesma composição, e isso é metade da sensação de template.

        Agora é um bloco editorial de duas colunas: o convite à esquerda, a
        ação à direita, com o d20 vazando pela borda. Mesmo conteúdo, mesma
        força de CTA, composição que não rima com o topo.
      */}
      <Reveal className="relative pb-24 pt-16 sm:pb-32 sm:pt-20">
        <Container>
          <div className="textura-grao relative overflow-hidden rounded-3xl border border-primary/20 bg-superficie px-6 py-12 shadow-[0_0_80px_-28px_color-mix(in_oklch,var(--qd-primaria)_55%,transparent)] sm:px-10 sm:py-14 lg:px-14">
            <D20MarcaDagua className="pointer-events-none absolute -right-24 -top-24 size-[30rem] text-secondary/[0.07]" />

            {/*
              A varredura: uma faixa de luz atravessa o painel quando ele
              entra na tela. É o alvo de conversão da página e acontece uma
              vez por visita, no fim da rolagem — a frequência exata em que
              um momento de deleite cabe sem virar tique.
            */}
            <span
              aria-hidden
              className="varredura pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_38%,color-mix(in_oklch,var(--qd-primaria)_26%,transparent)_50%,transparent_62%)]"
            />

            <div className="relative grid items-center gap-8 lg:grid-cols-[1.6fr_auto] lg:gap-16">
              <div className="max-w-2xl">
                <p className="rotulo-caps flex items-center gap-2 text-primary">
                  <MessageCircle className="size-4" aria-hidden />
                  {t("comunidade.rotulo")}
                </p>
                <h2 className="titulo-display titulo-secao mt-3">{t("comunidade.titulo")}</h2>
                <p className="mt-4 max-w-xl text-lg text-foreground/80">{t("comunidade.corpo")}</p>
              </div>

              <a
                href={SITE_LINKS.whatsappComunidade}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "marca", size: "lg", className: "w-full shrink-0 lg:w-auto" })}
              >
                <MessageCircle className="size-4" aria-hidden />
                {t("comunidade.cta")}
              </a>
            </div>
          </div>
        </Container>
      </Reveal>
    </>
  );
}
