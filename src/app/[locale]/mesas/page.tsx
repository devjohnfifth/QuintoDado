import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Dices } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaSessao } from "@/lib/supabase/usuario-da-sessao";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { Reveal } from "@/components/site/reveal";
import { FiltroMesas, type ContagemMesas } from "@/components/site/filtro-mesas";
import { MesaCard, type MesaCardData } from "@/components/site/mesa-card";
import { Container } from "@/components/site/container";
import { CapaPagina } from "@/components/site/capa-pagina";
import { EstadoVazio } from "@/components/site/estado-vazio";
import { GradeAdaptavel } from "@/components/site/grade-adaptavel";
import { BlocoFechamento } from "@/components/site/bloco-fechamento";
import { minhasInscricoes } from "@/lib/mesas/minhas-inscricoes";
import { lotadasPorUltimo } from "@/lib/mesas/vagas";
import { Paginacao, fatiar } from "@/components/site/paginacao";
import mesaEscudo from "@/assets/eventos/uaiventura-mesa-escudo.webp";
import { buttonVariants } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const title = "RPG de mesa: mesas abertas — Quinto Dado";
  const description =
    "Encontre uma mesa de RPG aberta no Quinto Dado: one-shots, aventuras e campanhas, online e presenciais, com o Mestre Quintão e outros mestres cadastrados. Vagas limitadas, linhas e véus combinados antes de começar.";
  return {
    title,
    description,
    alternates: { canonical: "/mesas" },
    openGraph: { title, description, locale, type: "website" },
  };
}

type Filtros = { sistema?: string; modalidade?: string; preco?: string; pagina?: string };

/** Quantas mesas por página — 12 fecha quatro fileiras de três. */
const POR_PAGINA = 12;

async function buscarSistemasFavoritos(): Promise<Set<string>> {
  if (!isSupabaseConfigured()) return new Set();
  const user = await usuarioDaSessao();
  if (!user) return new Set();

  const supabase = await createClient();

  const { data: perfil } = await supabase
    .from("profiles")
    .select("sistemas_favoritos")
    .eq("id", user.id)
    .maybeSingle();
  return new Set(perfil?.sistemas_favoritos ?? []);
}

/**
 * Traz TODAS as mesas abertas, sem filtro.
 *
 * Antes cada filtro virava um `.eq()` na consulta. Parecia mais
 * eficiente e custava a informação que mais importa na tela: quantas
 * mesas existem em cada opção. Sem isso os chips não têm número, e sem
 * número o filtro volta a ser uma caixa fechada — a pessoa escolhe
 * "presencial" pra descobrir que não tem nenhuma.
 *
 * São dezenas de linhas, não milhares. Filtrar e contar em memória sai
 * mais barato que as duas idas ao banco que a alternativa exigiria.
 */
async function buscarMesas(favoritos: Set<string>): Promise<MesaCardData[]> {
  if (!isSupabaseConfigured()) {
    console.warn("[/mesas] Supabase não configurado — mostrando estado vazio (ver .env.example).");
    return [];
  }

  const supabase = await createClient();
  const query = supabase
    .from("mesas")
    .select(
      "sistema_id, id, slug, titulo, sinopse, tipo, modalidade, cidade_uf, classificacao, nivel_experiencia, preco_centavos, frequencia, qtd_sessoes, data_inicio, horario_inicio, horario_fim, vagas_total, min_jogadores, banner_url, link_externo, sistemas(nome, slug), sistema_outro, vagas_preenchidas, jogadores_aprovados, eventos(titulo), profiles!mesas_mestre_id_fkey(nome_exibicao, avatar_url)",
    )
    .in("status", ["publicada", "confirmada", "em_andamento"])
    .order("data_inicio", { ascending: true });

  const { data, error } = await query;

  if (error) {
    console.error("[/mesas] erro ao buscar mesas:", error.message);
    return [];
  }

  const filtradas = (data ?? []) as unknown as MesaCardData[];

  // Mesas dos sistemas favoritos do usuário logado sobem pro topo — a data
  // continua sendo o critério de ordem dentro de cada grupo (favorita ou
  // não), já que .sort() é estável.
  if (favoritos.size > 0) {
    filtradas.sort((a, b) => {
      const aFav = a.sistema_id && favoritos.has(a.sistema_id) ? 0 : 1;
      const bFav = b.sistema_id && favoritos.has(b.sistema_id) ? 0 : 1;
      return aFav - bFav;
    });
  }

  // Por último, e por isso o critério mais forte: mesa cheia vai pro fim.
  // Não adianta ser do sistema favorito e começar amanhã se não dá pra
  // entrar. Os dois sorts acima continuam valendo dentro de cada grupo.
  return lotadasPorUltimo(filtradas);
}

async function ehAdmin() {
  if (!isSupabaseConfigured()) return false;
  const user = await usuarioDaSessao();
  if (!user) return false;

  const supabase = await createClient();
  const { data: perfil } = await supabase
    .from("profiles")
    .select("papel")
    .eq("id", user.id)
    .maybeSingle();
  return perfil?.papel === "admin";
}

/** Aplica os filtros da URL sobre o conjunto já carregado. */
function aplicarFiltros(mesas: MesaCardData[], filtros: Filtros): MesaCardData[] {
  return mesas.filter((mesa) => {
    if (filtros.modalidade === "online" || filtros.modalidade === "presencial") {
      if (mesa.modalidade !== filtros.modalidade) return false;
    }
    if (filtros.preco === "gratis" && (mesa.preco_centavos ?? 0) !== 0) return false;
    if (filtros.preco === "pago" && (mesa.preco_centavos ?? 0) <= 0) return false;
    if (filtros.sistema && mesa.sistemas?.slug !== filtros.sistema) return false;
    return true;
  });
}

/**
 * Quantas mesas em cada opção de filtro — o número que vai no chip.
 *
 * Conta sempre sobre o conjunto INTEIRO, não sobre o já filtrado: o chip
 * precisa dizer quantas mesas aquela opção tem, não quantas sobrariam se
 * somada à escolha atual. Contar sobre o filtrado zera tudo que não foi
 * escolhido e transforma a fileira numa fileira de zeros.
 */
function contarMesas(mesas: MesaCardData[]): ContagemMesas {
  const modalidade: Record<string, number> = {};
  const preco: Record<string, number> = { gratis: 0, pago: 0 };
  const sistema: Record<string, { nome: string; n: number }> = {};

  for (const mesa of mesas) {
    if (mesa.modalidade) modalidade[mesa.modalidade] = (modalidade[mesa.modalidade] ?? 0) + 1;
    preco[(mesa.preco_centavos ?? 0) > 0 ? "pago" : "gratis"] += 1;
    const s = mesa.sistemas;
    if (s?.slug) {
      sistema[s.slug] = { nome: s.nome, n: (sistema[s.slug]?.n ?? 0) + 1 };
    }
  }

  return { total: mesas.length, modalidade, preco, sistema } as unknown as ContagemMesas;
}

export default async function MesasPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Filtros>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const filtros = await searchParams;
  const t = await getTranslations("Mesas");
  const tPag = await getTranslations("Paginacao");
  const sistemasFavoritos = await buscarSistemasFavoritos();
  const [todasAsMesas, admin] = await Promise.all([
    buscarMesas(sistemasFavoritos),
    ehAdmin(),
  ]);
  const contagem = contarMesas(todasAsMesas);
  const todasMesas = aplicarFiltros(todasAsMesas, filtros);
  const temFiltroAtivo = Boolean(filtros.sistema || filtros.modalidade || filtros.preco);
  // Paginação em memória: a ordenação por sistema favorito depende do
  // conjunto todo (ver buscarMesas), então a fatia sai depois dela.
  const { pagina, totalPaginas, fatia: mesas, total } = fatiar(todasMesas, filtros.pagina, POR_PAGINA);
  // Onde a pessoa logada já se candidatou, só pras mesas desta página.
  const situacoes = await minhasInscricoes(mesas.map((m) => m.id ?? ""));

  return (
    <>
    <CapaPagina
      icone={Dices}
      titulo={t("titulo")}
      subtitulo={t("subtitulo")}
      imagem={mesaEscudo}
      acoes={
        admin && (
          <Link href="/admin/mesas/nova" className={buttonVariants({ variant: "marca" })}>
            {t("novaMesa")}
          </Link>
        )
      }
    />
    <Container className="py-12">
      <Reveal>
        <FiltroMesas contagem={contagem} filtros={filtros} />
      </Reveal>

      <Reveal className="mt-6">
        {mesas.length === 0 ? (
          <EstadoVazio
            icone={Dices}
            titulo={temFiltroAtivo ? t("filtros.semResultadoTitulo") : t("vazioTitulo")}
            corpo={temFiltroAtivo ? t("filtros.semResultadoCorpo") : t("vazioCorpo")}
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{tPag("contagem", { total })}</p>
            <GradeAdaptavel
              itens={mesas}
              chave={(m) => m.slug}
              variante="lista"
              render={(mesa) => (
                <MesaCard
                  mesa={mesa}
                  situacao={mesa.id ? situacoes.get(mesa.id) : undefined}
                  favorito={Boolean(mesa.sistema_id && sistemasFavoritos.has(mesa.sistema_id))}
                />
              )}
            />
            <Paginacao
              caminho="/mesas"
              pagina={pagina}
              totalPaginas={totalPaginas}
              filtros={{ sistema: filtros.sistema, modalidade: filtros.modalidade, preco: filtros.preco }}
            />
          </>
        )}
      </Reveal>
    </Container>

    {/* Quem não achou mesa aqui tem pra onde ir — antes a página acabava na
        grade e sobrava meia tela preta até o rodapé. */}
    <BlocoFechamento caminhos={["mesaquest", "presencial", "suplementos"]} />
    </>
  );
}
