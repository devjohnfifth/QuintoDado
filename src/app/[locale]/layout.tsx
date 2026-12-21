import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { mensagensDoCliente } from "@/i18n/mensagens-do-cliente";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import bannerOg from "@/assets/brand/banner-og.webp";
import "../globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

/**
 * Duas fontes, não três.
 *
 * Eram Inter (corpo), Space Grotesk (títulos menores e selos) e Bricolage
 * (display). Três grotescas parecidas disputando a mesma voz — e três
 * downloads. Com pesos e tamanhos próximos, ninguém notava a diferença
 * entre a Space Grotesk e a Inter; o que se notava era o site não ter
 * caráter nenhum.
 *
 * Agora o par tem contraste de verdade: a Bricolage, que é larga e com
 * personalidade, assume display E títulos; a Inter, neutra, fica com corpo,
 * interface e os rótulos em caixa-alta. Uma fala, a outra informa.
 */
const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
});

// `--font-heading` aponta pra esta mesma fonte no globals.css — uma
// declaração só, um download só.

/**
 * A terceira fonte, e a exceção que confirma a regra acima.
 *
 * O comentário ao lado diz "duas, não três", e isso continua valendo pras
 * fontes que CARREGAM o site: display e corpo. Esta não carrega nada — ela
 * assina. Aparece uma vez, no fim da home, na linha em que o Quintão fala
 * na primeira pessoa. Uma grotesca não consegue fazer isso: letra de mão
 * diz "escrito por uma pessoa" antes de a frase ser lida, que é
 * exatamente o que aquela linha precisa dizer.
 *
 * `preload: false` não é descuido. A Space Grotesk saiu daqui justamente
 * por baixar um terceiro woff2 com `<link rel=preload>` em TODA página sem
 * desenhar um pixel na maioria delas. Sem preload, o navegador só vai
 * buscar a Caveat quando encontrar texto que a use — ou seja, na home, e
 * depois do conteúdo que importa. Um peso só, latin só.
 */
const caveat = Caveat({
  variable: "--font-mao",
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  // Tem que ser o MESMO `--qd-fundo` do globals.css. Ficou em #0B0B14, da
  // paleta antiga, depois da troca pra "luz de mesa" — e isso aparece: no
  // Chrome do Android a barra de status fica num azulado que não bate com o
  // topo da página, e no iOS o salto é o mesmo na área de rolagem elástica.
  themeColor: "#0a0a0b",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.home" });

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: t("title"),
    description: t("description"),
    alternates: { canonical: "/" },
    openGraph: {
      title: t("title"),
      description: t("description"),
      locale,
      type: "website",
      images: [{ url: bannerOg.src, width: bannerOg.width, height: bannerOg.height }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: [bannerOg.src],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const nav = await getTranslations({ locale, namespace: "Nav" });

  return (
    <html lang={locale} className="dark">
      <body
        className={`${inter.variable} ${bricolage.variable} ${caveat.variable} antialiased`}
      >
        <NextIntlClientProvider messages={mensagensDoCliente(messages)}>
          <a
            href="#conteudo"
            className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:rounded-lg focus-visible:bg-primary focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-medium focus-visible:text-primary-foreground"
          >
            {nav("pularParaConteudo")}
          </a>
          <div className="relative isolate flex min-h-screen flex-col">
            {/*
                O halo de marca saiu daqui: eram dois radiais, ambar a
                esquerda e roxo a direita, no alto de TODA pagina. Com o
                cabecalho em pilula flutuando sobre a foto do heroi, ele
                deixou de ser um brilho atras do conteudo e virou uma faixa
                laranja-pra-roxo atravessada no topo, logo atras das pilulas.

                A pilula ja resolve o que o halo resolvia: o topo nao abre
                mais preto chapado, porque tem vidro e marca ali. O utilitario
                continua no globals.css — o 404 da raiz ainda usa, e la ele
                faz sentido: aquela pagina e um documento proprio, sem heroi
                e sem foto nenhuma pra dar cor.
            */}
            <SiteHeader />
            <main id="conteudo" className="flex-1">
              {children}
            </main>
            <SiteFooter />
          </div>
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
