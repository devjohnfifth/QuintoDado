import { Suspense } from "react";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookOpen, Dices, ArrowRight, ChevronDown } from "lucide-react";
import { IconeWhatsApp } from "@/components/site/icone-whatsapp";
import { BarraComunidadeMovel } from "@/components/site/barra-comunidade-movel";
import { Link } from "@/i18n/navigation";
import { SITE_LINKS } from "@/lib/site-links";
import { Reveal } from "@/components/site/reveal";
import { TrilhaCasas } from "@/components/site/trilha-casas";
import { ConversaTaverna } from "@/components/site/conversa-taverna";
import { MapaDoReino } from "@/components/site/mapa-do-reino";
import { Container, HEROI_SOB_CABECALHO } from "@/components/site/container";
import { GradeAdaptavel } from "@/components/site/grade-adaptavel";
import { MesaCard, type MesaCardData } from "@/components/site/mesa-card";
import { minhasInscricoes } from "@/lib/mesas/minhas-inscricoes";
import { filtroAindaAcontece, lotadasPorUltimo, mesaLotada } from "@/lib/mesas/vagas";
import { hojeNoBrasil } from "@/lib/mesas/horario";
import { listaDeCidades } from "@/lib/mesas/cidades";
import { SuplementoCard } from "@/components/site/suplemento-card";
import { Carrossel } from "@/components/site/carrossel";
import { EstanteSuplementos } from "@/components/site/estante-suplementos";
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
import { DadoQueSegue } from "@/components/site/dado-que-segue";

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
    // Sem este piso, a mesa MAIS VELHA abria a seção: a home mostrou por
    // semanas uma mesa de 22/NOV com o selo COMEÇA. Ver `filtroAindaAcontece`.
    .or(filtroAindaAcontece(hojeNoBrasil()))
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
    .select(
      "slug, titulo, subtitulo, modalidade, cidade_uf, data_inicio, data_fim, banner_url, criado_em, evento_ingresso_tipos(preco_centavos)",
    )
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
      .in("status", ["publicada", "confirmada", "em_andamento"])
      // Exatamente o mesmo filtro da vitrine. Contar por uma regra e listar
      // por outra é como o herói passou a dizer "2 mesas abertas" em cima de
      // uma seção com 3 cards.
      .or(filtroAindaAcontece(hojeNoBrasil())),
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
  // `py-3` na versão do celular: só o texto são 20px de altura, e um alvo de
  // 20px é metade do mínimo confortável pro dedo. O padding sobe pra 44 sem
  // mudar nada no desenho, porque o link já está centralizado e sozinho.
  const link = (classe: string) => (
    <Link
      href={verTodos.href}
      className={`items-center gap-1 text-sm font-medium text-primary hover:underline ${classe}`}
    >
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
            <h2 className="titulo-display titulo-secao titulo-revela">{titulo}</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">{subtitulo}</p>
          </div>
          {link("hidden shrink-0 sm:inline-flex")}
        </div>
        {!sangra && <div className="mt-10 sm:mt-12">{children}</div>}
        {link(`${sangra ? "mt-7" : "mt-5"} flex justify-center py-3 sm:hidden`)}
      </Container>
      {/* Fora do Container de propósito: a trilha começa alinhada ao título
          e corre até sair pela direita. É o que diz "tem mais" sem precisar
          de seta nem de texto. */}
      {sangra && <div className="mt-10 sm:mt-12">{children}</div>}
    </Reveal>
  );
}


/**
 * Os três números do herói (mesas, suplementos, tabelas).
 *
 * Separados porque são a ÚNICA coisa do herói que depende do banco. Com eles
 * no corpo da página, o herói inteiro — foto incluída — só entrava no stream
 * depois das consultas responderem, e o <link rel=preload> da foto ia junto:
 * ele saía no byte 159.238 de um HTML de 231 KB, 69% documento adentro, atrás
 * de 139 KB de script. O navegador só descobria a imagem do LCP um segundo
 * depois de já ter todo o CSS e o JS em mãos.
 *
 * Agora a foto está na casca, que o React descarrega primeiro, e o preload
 * dela sobe pro <head>. Os números chegam depois, por streaming.
 */
async function NumerosDoHero() {
  const [t, contagem] = await Promise.all([getTranslations("Home"), contarConteudo()]);

  return (
      <ul
        className="heroi-entra mx-auto mt-10 flex max-w-lg flex-wrap items-center justify-center gap-x-7 gap-y-2"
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
            // `-my-1.5 py-1.5`: os três números tinham 32px de alvo,
            // abaixo do piso de 44. O resto da página é escrupulosa
            // com isso (logo, "ver todos", linhas do FAQ); estes
            // escaparam. A margem negativa devolve o espaço.
            className="group -my-1.5 flex items-baseline gap-2 py-1.5 transition-colors duration-200 ease-[--ease-suave] hover:text-foreground"
          >
            <span className="titulo-display text-2xl text-primary sm:text-3xl">
              <NumeroAnimado valor={stat.n} />
            </span>
            {/* O rótulo já traz o número por causa do plural; aqui só
                interessa a palavra, então o número sai do texto. */}
            <span className="text-sm text-muted-foreground transition-colors duration-200 ease-[--ease-suave] group-hover:text-foreground">
              {stat.rotulo.replace(/^\d+\s*/, "")}
            </span>
          </Link>
        </li>
      ))}
      </ul>
  );
}

/**
 * Reserva a altura da fileira de números enquanto ela não chega.
 *
 * Sem isto o herói encolheria e cresceria de novo no meio do carregamento,
 * empurrando a página — justamente o que o preload acima foi arrumar.
 */
function NumerosCarregando() {
  return (
    <ul
      aria-hidden
      className="mx-auto mt-10 flex max-w-lg flex-wrap items-center justify-center gap-x-7 gap-y-2"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-baseline gap-2 py-1.5">
          <span className="titulo-display text-2xl text-primary/25 sm:text-3xl">—</span>
          <span className="h-4 w-24 rounded bg-muted/30" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Notícias, últimos suplementos e mesas abertas — os três blocos que falam
 * com o banco. Ficam atrás de um <Suspense> pra não segurar o herói nem o
 * FAQ, que não dependem de consulta nenhuma.
 */
async function SecoesDeConteudo() {
  const [t, mesasAbertas, eventosAbertos, todosSuplementos] = await Promise.all([
    getTranslations("Home"),
    buscarMesasAbertas(),
    buscarEventosAbertos(),
    listarSuplementos(),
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
  const temEvento = eventosAbertos.length > 0;
  const renderNoticia = (n: (typeof noticias)[number], destaque: boolean) =>
    n.tipo === "evento" ? (
      <EventoCard evento={n.evento} destaque={destaque} />
    ) : (
      <SuplementoCard suplemento={n.suplemento} destaque={destaque} noticia />
    );

  return (
    <>
      {/*
        A seção só se chama "Notícias" quando TEM notícia.

        `noticias` é evento + suplemento novo. Sem nenhum evento publicado,
        o visitante via uma seção intitulada "Notícias", subtitulada
        "eventos e suplementos novos", contendo três suplementos, com um
        link "Ver eventos" pra uma página que diz "Nenhum evento aberto
        agora". O nome, o subtítulo, o conteúdo e o destino discordavam
        entre si — e logo abaixo vinha "Últimos suplementos" com mais seis,
        o que dava nove cards do mesmo tipo em sequência.

        Sem evento, ela vira "Novidades" e aponta pros suplementos, que é o
        que ela de fato tem.
      */}
      {noticias.length > 0 && (
        <SecaoHome
          titulo={temEvento ? t("eventos.titulo") : t("eventos.tituloSemEvento")}
          subtitulo={temEvento ? t("eventos.subtitulo") : t("eventos.subtituloSemEvento")}
          verTodos={
            temEvento
              ? { href: "/eventos", texto: t("eventos.verTodos") }
              : { href: "/suplementos", texto: t("suplementosRecentes.verTodos") }
          }
          respiro="amplo"
        >
          {noticias.length <= 3 ? (
            <GradeAdaptavel
              itens={noticias}
              chave={(n) => n.chave}
              render={renderNoticia}
              temImagem={(n) => Boolean(n.tipo === "evento" ? n.evento.banner_url : n.suplemento.capa_url)}
            />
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

      {/*
        Os suplementos saem do molde de `SecaoHome` e viram estante: peças
        de pé, com lombada, apoiadas numa tábua. Eram a TERCEIRA fileira
        seguida de cards deitados 16:9 na mesma página — a seção de cima
        usa a mesma forma, e três iguais em sequência leem como template.
        Detalhe em estante-suplementos.tsx.
      */}
      {suplementos.length > 0 && (
        <EstanteSuplementos suplementos={suplementos} total={publicados.length} />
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
    </>
  );
}

/**
 * Pra onde cada ficha do herói leva.
 *
 * Mora fora do componente porque é rota, não texto: o arquivo de
 * mensagem guarda o que se lê, não pra onde se vai. Se um dia o inglês
 * entrar, as três frases mudam e estes três caminhos não.
 *
 * A primeira vai pro FAQ da própria página, e não pra /mesas: quem
 * clica em "nunca joguei" não está procurando uma mesa ainda, está
 * procurando permissão pra entrar.
 */
const DESTINO_DAS_PORTAS = ["#duvidas", "/mesas?modalidade=online", "/presencial"] as const;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  // A FAQ vem por `t.raw` (é uma lista), então o ICU não interpola sozinho.
  // A lista de cidades entra aqui pra ninguém precisar reescrever a resposta
  // quando uma cidade nova for atendida.
  const portas = t.raw("hero.portas") as { rotulo: string; texto: string }[];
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
      {/*
        O HERÓI: a mesa sob o abajur.

        A composição anterior era eyebrow + h1 + parágrafo + dois botões,
        tudo alinhado à esquerda sobre uma foto de fundo. Funciona, e é
        exatamente o layout que qualquer gerador de página cospe — "texto
        de um lado, imagem do outro". Não dizia nada sobre ESTE projeto.

        Agora o conteúdo fica DENTRO do foco de luz, centrado, e a foto
        escurece em volta. O âmbar deixa de ser cor de botão e passa a ser
        a lâmpada: a identidade inteira do projeto ("luz de mesa", âmbar é
        a luz, roxo é a sombra) executada na primeira tela, em vez de
        descrita num arquivo de design.

        O h1 não mudou uma vírgula — é ele que ranqueia, e redesenho não é
        motivo pra mexer em SEO que funciona.
      */}
      <section
        id="heroi"
        className={`${HEROI_SOB_CABECALHO} textura-grao relative isolate flex min-h-[86svh] items-center overflow-hidden`}
      >
        <Image
          src={grupoJogandoRpg}
          alt=""
          fill
          priority
          placeholder="blur"
          className="parallax-heroi -z-30 object-cover"
          sizes="100vw"
        />
        {/* Penumbra primeiro, luz depois: a ordem importa, porque a luz
            precisa cair SOBRE a sombra pra ler como foco de abajur. */}
        <div aria-hidden className="heroi-penumbra absolute inset-0 -z-20" />
        <div aria-hidden className="heroi-luz absolute inset-0 -z-10" />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-background to-transparent"
        />

        {/*
          O d20 continua, e continua roxo: na paleta ele é SOMBRA, o objeto
          que a luz encontra. Mas sai do meio da composição e vai pra quina
          — agora o centro é a luz, e nada pode disputar com ela.
        */}
        <DadoQueSegue className="-right-24 top-[6%] -z-10 size-[15rem] opacity-70 sm:-right-16 sm:size-[19rem] lg:right-[3%] lg:top-[8%] lg:size-[22rem]" />

        <Container className="py-20 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h1>
              <span
                className="heroi-entra rotulo-caps block text-primary/90"
                style={{ "--heroi-dist": "8px", "--heroi-dur": "480ms" } as React.CSSProperties}
              >
                {t("hero.eyebrow")}
              </span>
              <span className="heroi-revela titulo-display titulo-hero mt-4 block pb-[0.1em] drop-shadow-[0_6px_40px_rgba(11,11,20,0.9)]">
                {t("hero.titulo")}
              </span>
            </h1>

            <p
              className="heroi-entra mx-auto mt-5 max-w-xl text-balance text-foreground/85 sm:text-lg"
              style={{ "--heroi-atraso": "90ms", "--heroi-dist": "10px" } as React.CSSProperties}
            >
              {t("hero.subtitulo")}
            </p>

            <div
              className="heroi-entra mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row"
              style={{ "--heroi-atraso": "160ms", "--heroi-dist": "8px" } as React.CSSProperties}
            >
              <a
                href={SITE_LINKS.whatsappComunidade}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "marca", size: "lg", className: "w-full sm:w-auto" })}
              >
                <IconeWhatsApp className="size-4" />
                {t("hero.ctaComunidade")}
              </a>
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

            <p
              className="heroi-entra mt-3 text-sm text-foreground/70"
              style={{ "--heroi-atraso": "190ms", "--heroi-dist": "6px" } as React.CSSProperties}
            >
              {t("hero.ctaComunidadeAviso")}
            </p>
          </div>

          {/*
            AS TRÊS FICHAS.

            Isto substitui o parágrafo "nunca jogou RPG?" e a linha de
            números. Os dois eram texto pedindo pra ser lido; estas são três
            portas pedindo pra serem escolhidas — e a pesquisa de landing
            page converge nisso: quem chega não quer saber o que o site é,
            quer saber QUAL DELAS É ELE.

            Tortas de propósito, cada uma num ângulo. Três cards alinhados
            viram tabela de preço, e tabela de preço é o oposto de "senta
            aqui". No hover a ficha se endireita e sobe: o gesto de pegar o
            papel da mesa.
          */}
          <ul className="mx-auto mt-14 grid max-w-4xl gap-3 sm:grid-cols-3 sm:gap-4">
            {portas.map((porta, i) => (
              <li key={porta.rotulo}>
                <Link
                  href={DESTINO_DAS_PORTAS[i]}
                  className="heroi-ficha heroi-entra group flex h-full flex-col rounded-2xl border border-primary/25 bg-[color-mix(in_oklch,var(--qd-superficie-1)_82%,transparent)] p-5 text-left backdrop-blur-sm hover:border-primary/60 hover:bg-[color-mix(in_oklch,var(--qd-superficie-2)_92%,transparent)]"
                  style={
                    {
                      "--heroi-atraso": `${260 + i * 70}ms`,
                      "--heroi-dist": "12px",
                    } as React.CSSProperties
                  }
                >
                  <span className="flex items-center justify-between gap-2 font-heading font-bold text-foreground">
                    {porta.rotulo}
                    <ArrowRight
                      className="size-4 shrink-0 text-primary transition-transform duration-[--dur-toque] ease-[--ease-suave] group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                  <span className="mt-1.5 text-sm text-muted-foreground">{porta.texto}</span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Os números ficam, mas pequenos e embaixo das fichas: eles são
              prova social, não chamada. Antes disputavam espaço com o h1. */}
          <Suspense fallback={<NumerosCarregando />}>
            <NumerosDoHero />
          </Suspense>
        </Container>

        <a
          href="#conteudo"
          className="heroi-entra rotulo-caps absolute inset-x-0 bottom-6 hidden flex-col items-center gap-1.5 text-foreground/60 transition-colors duration-[--dur-toque] ease-[--ease-suave] hover:text-foreground sm:flex"
          style={{ "--heroi-atraso": "480ms", "--heroi-dist": "0px", "--heroi-dur": "500ms" } as React.CSSProperties}
        >
          {t("hero.rolar")}
          <ChevronDown className="size-4" aria-hidden />
        </a>
      </section>

      <Suspense fallback={null}>
        <SecoesDeConteudo />
      </Suspense>

      <TrilhaCasas />

      {/*
        O reino entra em <Suspense> próprio: ele consulta o banco (quantas
        mesas presenciais por cidade) e não pode voltar a segurar o primeiro
        byte da home, que é exatamente o que acabamos de desfazer.
      */}
      <Suspense fallback={null}>
        <MapaDoReino />
      </Suspense>

      {/* FAQ — também vira dado estruturado FAQPage logo abaixo */}
      <Reveal id="duvidas" className="textura-grao relative border-y border-border/50 bg-superficie py-20 sm:py-28">
        {/* O d20 vazando pela borda marca o bloco antes de qualquer texto —
            era isto que faltava: rolando, o FAQ começava sem aviso nenhum,
            no mesmo preto da seção anterior. */}
        <D20MarcaDagua className="pointer-events-none absolute -left-24 top-1/2 size-[26rem] -translate-y-1/2 text-secondary/[0.06]" />
        <Container className="relative">
          {/*
            O FAQ era um painel com borda e um acordeão de linhas iguais
            dentro — a forma mais genérica que existe pra isso. Virou lista
            editorial: o título fica fixo na coluna da esquerda enquanto as
            perguntas passam, e cada pergunta é uma ficha que ACENDE ao
            abrir, em vez de uma régua de 1px igual às outras seis.
          */}
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.6fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              {/* O rótulo "Dúvidas" acima de "Perguntas frequentes" saiu: é
                  a mesma palavra duas vezes, em dois tamanhos. O título
                  carrega o próprio peso. */}
              <h2 className="titulo-display titulo-secao titulo-revela">{t("faq.titulo")}</h2>
              <p className="mt-4 max-w-xs text-muted-foreground">{t("faq.subtitulo")}</p>

              {/*
                A coluna fixa ficava 600px vazia enquanto as sete perguntas
                passavam ao lado. Agora o espaço trabalha: quem chegou ao
                fim do FAQ sem achar a própria dúvida tem, ali, a saída —
                com a cara de quem vai responder. É o lugar mais barato da
                página pra pôr uma conversão, porque quem lê FAQ inteiro
                está decidindo.
              */}
              <div className="relative mt-8 max-w-xs overflow-hidden rounded-2xl border border-primary/25 bg-background/50 p-5">
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--qd-primaria)_30%,transparent),transparent_70%)]"
                />
                <Image
                  src={mestreQuintao}
                  alt=""
                  className="relative size-11 rounded-full object-cover object-top ring-1 ring-primary/30"
                />
                <p className="relative mt-3 font-heading font-bold text-foreground">{t("faq.aindaDuvida")}</p>
                <p className="relative mt-1 text-sm text-muted-foreground">{t("faq.aindaDuvidaTexto")}</p>
                <a
                  href={SITE_LINKS.whatsappComunidade}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  <IconeWhatsApp className="size-4" aria-hidden />
                  {t("faq.aindaDuvidaCta")}
                </a>
              </div>
            </div>

            <div>
              {/* O respiro mora no `summary`, não no `details`: com `py-5` no
                  pai, a linha clicável tinha os 30px da própria frase e o
                  padding ficava de fora do alvo. Dedo em linha de 30px erra.
                  Movido pra dentro, o alvo passa de 30 pra 70px de altura sem
                  mudar um pixel do desenho. */}
              {perguntasFaq.map((item, i) => (
                // A primeira nasce aberta. Sete perguntas todas fechadas fazem o bloco
                // parecer decoração: nada ali promete que vale abrir, e as
                // respostas que mais convertem um iniciante estavam atrás do
                // primeiro clique que ninguém dá.
                <details key={item.pergunta} open={i === 0} className="faq-ficha group">
                  <summary className="flex cursor-pointer list-none items-start gap-3.5 px-3 py-4 marker:content-none sm:px-4">
                    {/*
                      Os números 01–07 saíram.

                      Eles davam cara de índice de revista, mas índice numera
                      porque a ORDEM significa alguma coisa — capítulo 3 vem
                      depois do 2. Aqui a ordem é arbitrária: nada acontece se
                      "Quanto custa jogar?" for a 02 ou a 05. Numerar uma lista
                      cujo sequenciamento não informa nada é ornamento que
                      finge ser estrutura, e ainda rouba 36px da largura da
                      pergunta em telas estreitas.

                      No lugar entrou o d20 da marca: apagado quando a resposta
                      está fechada, aceso em âmbar e girado um quinto de volta
                      quando abre. É o mesmo gesto do dado parando numa face —
                      o marcador diz o estado E é a assinatura do site, em vez
                      de ser um fio neutro que poderia estar em qualquer lugar.
                    */}
                    <svg
                      aria-hidden
                      viewBox="0 0 100 100"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinejoin="round"
                      className="faq-d20 mt-0.5"
                    >
                      <path d="M50 6 L88 28 V72 L50 94 L12 72 V28 Z" />
                    </svg>
                    <span className="flex-1 font-heading text-lg font-bold leading-snug transition-colors duration-200 ease-[--ease-suave] group-hover:text-primary group-open:text-primary">
                      {item.pergunta}
                    </span>
                    <ChevronDown
                      className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[--ease-suave] group-open:rotate-180 group-open:text-primary"
                      aria-hidden
                    />
                  </summary>
                  <p className="-mt-1 max-w-[62ch] pb-5 pl-[3.4rem] pr-4 text-foreground/70 motion-safe:animate-[resposta-abre_240ms_var(--ease-suave)] sm:pl-[3.9rem]">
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
      <Reveal className="relative pb-40 pt-16 sm:pb-32 sm:pt-20">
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

            <div className="relative grid items-center gap-10 lg:grid-cols-[1.4fr_auto] lg:gap-16">
              <div className="max-w-2xl">
                {/* "Comunidade" acima de "A comunidade do Quinto Dado" era
                    a palavra repetida em dois tamanhos. O símbolo do
                    WhatsApp fica — ele diz algo que o título não diz — e
                    passa a acompanhar o h2 em vez de encimar um rótulo. */}
                <h2 className="titulo-display titulo-secao titulo-revela flex items-center gap-3">
                  <IconeWhatsApp className="size-7 shrink-0 text-primary" />
                  {t("comunidade.titulo")}
                </h2>
                <p className="mt-4 max-w-xl text-lg text-foreground/80">{t("comunidade.corpo")}</p>

                {/* O que a pessoa GANHA, em três linhas curtas. Antes o
                    bloco pedia a entrada sem dizer o que tem lá dentro —
                    e "entre no grupo" sozinho é um pedido, não uma oferta. */}
                {/* Numeradas, não com tique. Tique diz "está incluso", que é
                    linguagem de tabela de preço; número diz "são três coisas,
                    e são estas". E os três quadrados âmbar dão ao bloco três
                    pontos de luz na altura do olho. */}
                <ul className="mt-7 grid gap-x-8 gap-y-3.5 text-sm text-foreground/80 sm:grid-cols-2">
                  {["vagaPrimeiro", "materialAntes", "gentePerto"].map((chave, i) => (
                    <li key={chave} className="flex items-center gap-3">
                      <span aria-hidden className="vantagem-numero">
                        {i + 1}
                      </span>
                      {t(`comunidade.${chave}`)}
                    </li>
                  ))}
                </ul>

                {/*
                  A assinatura, de próprio punho.

                  Aqui havia o bloco de foto redonda + duas linhas de legenda
                  — a forma de "autor do post" que todo blog usa, e que faz a
                  frase ler como metadado. Mas ela não é metadado: é a única
                  frase da página em que uma pessoa fala por si, e vem no
                  instante exato do pedido.

                  Em letra de mão isso se resolve antes de a frase ser lida. A
                  cara do Quintão não sumiu do caminho de quem decide: ela
                  continua na ficha de dúvidas do FAQ, logo acima.
                */}
                {/*
                  O botão mora NESTA coluna, com o texto que o justifica, e
                  não embaixo do telefone.

                  Embaixo do telefone ele virava parte do aparelho: a coluna
                  lia como um objeto só — tela, botão, letrinha — e o pedido
                  se confundia com a captura de tela que serve de prova. Aqui
                  ele fecha o argumento que acabou de ser feito logo acima
                  (o que você ganha, em três linhas), que é de onde um botão
                  tira força.

                  `w-full` só no celular: lá a coluna é a tela inteira e o
                  alvo tem que caber no polegar. A partir do `sm` ele encolhe
                  pro tamanho da própria frase, senão vira uma faixa âmbar de
                  600px atravessando o painel.
                */}
                <div className="mt-8 flex flex-col items-start gap-2.5">
                  <a
                    href={SITE_LINKS.whatsappComunidade}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "marca", size: "lg", className: "w-full sm:w-auto" })}
                  >
                    <IconeWhatsApp className="size-4" />
                    {t("comunidade.cta")}
                  </a>
                  <p className="text-xs text-muted-foreground">{t("comunidade.semCusto")}</p>
                </div>

                {/*
                  A assinatura, de próprio punho.

                  Aqui havia o bloco de foto redonda + duas linhas de legenda
                  — a forma de "autor do post" que todo blog usa, e que faz a
                  frase ler como metadado. Mas ela não é metadado: é a única
                  frase da página em que uma pessoa fala por si, e vem no
                  instante exato do pedido. Por isso fica DEPOIS do botão: é a
                  última coisa dita, como numa carta.

                  Em letra de mão isso se resolve antes de a frase ser lida. A
                  cara do Quintão não sumiu do caminho de quem decide: ela
                  continua na ficha de dúvidas do FAQ, logo acima.
                */}
                <p className="assinatura-mao mt-9">{t("comunidade.assinaturaMao")}</p>
              </div>

              {/*
                A conversa fica aqui, ao lado do convite, e não numa seção
                própria: ela existe pra responder a última dúvida no instante
                do clique. Numa faixa separada, mais acima, viraria enfeite —
                aqui ela é a prova de que o grupo é conversa de gente, não
                lista de transmissão.

                Centrada nas duas larguras. No celular a coluna ocupa a tela
                inteira e o telefone tem 18,5rem fixos — alinhado à esquerda
                ele ficava encostado numa borda com um vão morto do outro
                lado, parecendo desencaixado. Aparelho se olha de frente.
              */}
              <div className="flex w-full shrink-0 justify-center lg:w-auto">
                <ConversaTaverna />
              </div>
            </div>
          </div>
        </Container>
      </Reveal>

      {/* A barra reserva espaço embaixo via `pb-24 sm:pb-0` no último bloco:
          sem isso ela cobre o fim do conteúdo, que aqui é justamente a
          assinatura do mestre e o aviso de que é grátis. */}
      <BarraComunidadeMovel observar="#heroi">
        <a
          href={SITE_LINKS.whatsappComunidade}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "marca", size: "lg" })}
        >
          <IconeWhatsApp className="size-4" />
          {t("hero.ctaComunidade")}
        </a>
      </BarraComunidadeMovel>
    </>
  );
}
