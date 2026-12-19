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
          className={buttonVariants({ variant: "marca", className: "h-11 px-4 sm:h-9" })}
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
      <div aria-hidden className="h-11 w-24 rounded-md bg-muted/40 sm:h-9" />
      <div aria-hidden className="size-11 lg:hidden" />
    </>
  );
}

export function SiteHeader() {
  // `barra-assenta` e `barra-encolhe` são ligadas à rolagem: a barra baixa de
  // 64 pra 52px e ganha sombra conforme a página desce, pra devolver altura ao
  // conteúdo sem sumir com a navegação.
  return (
    <header id="cabecalho-site" className="barra-assenta sticky top-0 z-40 border-b border-transparent bg-transparent backdrop-blur-0 supports-backdrop-filter:bg-transparent">
      {/* Largura própria: segue a coluna do conteúdo (que tem a margem de 10vw),
          mas nunca fica abaixo de 60rem — senão logo, menu e conta não cabem
          numa linha só em telas largas, onde os 10vw comem muito espaço. */}
      <div className={`barra-encolhe ${LARGURA_SITE} flex h-16 items-center justify-between gap-4`}>
        <Link
          href="/"
          // `-my-1.5 py-1.5`: o logo tem 32px de altura e é o atalho pra
          // home no celular. O padding sobe o alvo pra 44 e a margem
          // negativa devolve o espaço, então o cabeçalho não cresce.
          className="group -my-1.5 flex shrink-0 items-center gap-2 whitespace-nowrap py-1.5 font-heading text-lg font-bold tracking-tight"
        >
          <Image
            src={logo5d}
            alt=""
            priority
            className="h-8 w-8 rounded-md transition-transform duration-200 ease-out group-hover:scale-110 group-hover:rotate-3"
          />
          {/* Branco, não gradiente. O botão "Entrar" ao lado é âmbar sólido
              — a ação da barra. Dois âmbares lado a lado e nenhum lidera;
              o monograma em branco deixa a hierarquia óbvia. O gradiente
              recortado continua no rodapé, onde não disputa com nada. */}
          <span className="text-foreground">Quinto Dado</span>
        </Link>

        <DesktopNav />

        <div className="flex shrink-0 items-center gap-2">
          <Suspense fallback={<AcoesCarregando />}>
            <AcoesDaConta />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
