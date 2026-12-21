import { Suspense } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import logo5d from "@/assets/brand/logo-5d.png";
import { DesktopNav } from "./desktop-nav";
import { MobileNav } from "./mobile-nav";
import { AccountMenu } from "./account-menu";
import { NotificationBell } from "./notification-bell";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { usuarioDaSessao } from "@/lib/supabase/usuario-da-sessao";
import { buttonVariants } from "@/components/ui/button";
import { LARGURA_SITE } from "@/components/site/container";

async function buscarSessao() {
  if (!isSupabaseConfigured()) return null;

  try {
    // `usuarioDaSessao` corta o round-trip pra quem nunca logou e é
    // memoizada por requisição — então numa página como /mesas, que também
    // precisa saber quem é o usuário, o cabeçalho e a página dividem a mesma
    // ida ao servidor de auth em vez de pagarem uma cada.
    const user = await usuarioDaSessao();
    if (!user) return null;

    const supabase = await createClient();

    const [{ data: perfil }, { count: naoLidas }] = await Promise.all([
      supabase
        .from("profiles")
        .select("username, nome_exibicao, avatar_url, papel")
        .eq("id", user.id)
        .maybeSingle(),
      // Sem janela de tempo — ver buscarNotificacoesAction pro motivo:
      // não lida é não lida, não pode expirar sozinha.
      supabase
        .from("notificacoes")
        .select("id", { count: "exact", head: true })
        .eq("usuario_id", user.id)
        .is("lida_em", null),
    ]);

    if (!perfil) return null;

    return {
      perfil: {
        username: perfil.username as string,
        nomeExibicao: perfil.nome_exibicao as string,
        avatarUrl: perfil.avatar_url as string | null,
        papel: perfil.papel as string,
      },
      naoLidas: naoLidas ?? 0,
    };
  } catch {
    // Uma falha ao buscar sessão (ex.: instabilidade do Supabase) não pode
    // derrubar o site inteiro — cai pra visão de deslogado.
    return null;
  }
}

/**
 * O canto direito do cabeçalho — a única parte que depende de quem está
 * olhando. Fica separado porque é o único pedaço lento: pra visitante
 * logado são três idas ao Supabase (validar o JWT, ler o perfil, contar as
 * notificações). Enquanto isso ficou no corpo do cabeçalho, o site inteiro
 * esperava: nada de HTML saía até o Supabase responder, em toda página.
 *
 * Com o <Suspense> em volta, o resto da página (logo, menu, conteúdo) sai
 * na hora e este canto chega depois pelo streaming.
 */
async function AcoesDaConta() {
  const t = await getTranslations("Nav");
  const sessao = await buscarSessao();

  return (
    <>
      {sessao ? (
        <>
          <NotificationBell naoLidasIniciais={sessao.naoLidas} />
          <AccountMenu perfil={sessao.perfil} />
        </>
      ) : (
        // `h-11 sm:h-9`: 44px no celular, 36 no desktop. É a única ação
        // do cabeçalho pra quem não está logado, e 36px de altura num
        // dedo é alvo curto; no mouse, 36 é o certo.
        <Link
          href="/entrar"
          className={buttonVariants({ variant: "marca", className: "h-11 rounded-full px-4 sm:h-9" })}
        >
          {t("entrar")}
        </Link>
      )}
      <MobileNav logado={Boolean(sessao)} />
    </>
  );
}

/**
 * Reserva o espaço do canto da conta enquanto ele não chega.
 *
 * Tem que medir o mesmo que o estado final, senão o cabeçalho pula quando
 * o streaming completa — e um pulo no topo da página empurra o conteúdo
 * inteiro. As medidas saem de `AcoesDaConta`: o botão "Entrar" (h-11
 * sm:h-9) e o gatilho do menu móvel (size-11 lg:hidden).
 */
function AcoesCarregando() {
  return (
    <>
      <div aria-hidden className="h-11 w-24 rounded-full bg-muted/40 sm:h-9" />
      <div aria-hidden className="size-11 lg:hidden" />
    </>
  );
}

export function SiteHeader() {
  /*
    Duas pílulas, não uma barra.

    A barra de ponta a ponta cortava a foto do herói com uma faixa reta no
    topo — e era por isso que ela precisava nascer invisível e só aparecer
    depois de rolar (ver `barra-assenta` no globals.css). A pílula flutua
    sobre a cena: a foto passa em volta dela, então o vidro pode estar aceso
    desde o primeiro quadro, e o cabeçalho existe de verdade já no topo.

    São duas, e não uma centralizada, porque as metades têm donos
    diferentes: à esquerda a marca e para onde ir; à direita quem você é e
    o que fazer agora. Grudadas numa barra só, as duas disputam a mesma
    linha e nenhuma manda.

    `barra-encolhe` continua: a altura cai de 64 pra 52px conforme a página
    desce, devolvendo tela ao conteúdo sem sumir com a navegação.
  */
  return (
    <header id="cabecalho-site" className="pointer-events-none sticky top-0 z-40">
      <div className={`barra-encolhe ${LARGURA_SITE} flex h-16 items-center justify-between gap-3`}>
        {/* Pílula da esquerda: marca + navegação */}
        <div className="pilula pointer-events-auto flex min-w-0 items-center gap-0.5 p-1.5">
          <Link
            href="/"
            // `px-2 py-1.5` com o logo de 32px dá 44 de alvo sem engordar a
            // pílula: o padding dela já conta na altura total.
            className="group flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2 py-1.5 font-heading text-lg font-bold tracking-tight"
          >
            <Image
              src={logo5d}
              alt=""
              priority
              className="h-8 w-8 rounded-md transition-transform duration-200 ease-out group-hover:scale-110 group-hover:rotate-3"
            />
            {/* Branco, não gradiente. O botão "Entrar" na pílula ao lado é
                âmbar sólido — a ação da barra. Dois âmbares lado a lado e
                nenhum lidera. */}
            <span className="text-foreground">Quinto Dado</span>
          </Link>

          <DesktopNav />
        </div>

        {/* Pílula da direita: conta e ação */}
        <div className="pilula pointer-events-auto flex shrink-0 items-center gap-1 p-1.5">
          <Suspense fallback={<AcoesCarregando />}>
            <AcoesDaConta />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
