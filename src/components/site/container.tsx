import type { ElementType, ReactNode } from "react";

/**
 * A largura do site, num lugar só.
 *
 * Era `max-w-5xl px-4 sm:px-6 lg:px-[10vw]`, e a conta não fechava: numa tela
 * de 1920px o teto de 1024px já centralizava a caixa, e os 10vw de cada lado
 * comiam mais 384px DE DENTRO dela. Sobravam 640px úteis — 33% da tela — com
 * o conteúdo começando a 633px da borda esquerda. Era por isso que qualquer
 * tentativa de alinhar algo à esquerda lia como "levemente deslocado": não
 * havia esquerda, havia uma coluna estreita boiando no meio.
 *
 * Pior: o header tinha uma fórmula PRÓPRIA (`max(60rem, 100vw - 20vw)`) e
 * ficava com 912px enquanto a página ficava com 640. Logo e conteúdo nunca
 * começaram na mesma coluna. Agora a largura mora aqui e os dois a importam.
 *
 * O respiro lateral generoso continua — era pedido de quem usa zoom de 125% —
 * mas agora ele é padding de verdade, não desconto percentual sobre um teto
 * que já era pequeno. Em 1920px dá 1280px úteis; com zoom de 125% (viewport
 * de 1536) dá os mesmos 1280, que é o ponto onde o pedido original importa.
 */
export const LARGURA_SITE = "mx-auto w-full max-w-[88rem] px-5 sm:px-8 lg:px-12 xl:px-16";

/**
 * Puxa uma seção de topo pra DEBAIXO do cabeçalho.
 *
 * O cabeçalho é sticky, então ele ocupa 4rem no fluxo. Enquanto a barra
 * cheia existia, esse espaço era preenchido por ela e pelo halo de marca,
 * e ninguém percebia. Com o cabeçalho em duas pílulas flutuantes e o halo
 * removido, o mesmo espaço virou uma FAIXA PRETA de 64px no alto da
 * página, com a foto do herói começando só depois dela.
 *
 * Pílula que flutua pede conteúdo passando por baixo. Esta margem negativa
 * devolve os 4rem pra foto, que volta a sangrar até o topo da tela.
 *
 * O `pt-16` devolve o mesmo tanto por dentro: sem ele a foto subia e
 * levava o conteúdo junto, e numa seção que não é ancorada embaixo (a
 * de /presencial, por exemplo) o título ia parar colado nas pílulas.
 * A foto sangra até o topo; o texto fica exatamente onde estava.
 *
 * Só vai em seção de topo COM imagem de fundo. Página que abre com texto
 * (termos, suplementos) continua sem isso — lá o conteúdo ficaria escondido
 * atrás das pílulas.
 */
export const HEROI_SOB_CABECALHO = "-mt-16 pt-16";

const LARGURAS = {
  /** Largura do site: header, rodapé, listas e grades. */
  padrao: LARGURA_SITE,
  /**
   * Coluna de leitura (legal, formulários). Mais estreita de propósito: texto
   * corrido passa de ~65 caracteres por linha e o olho perde a volta.
   */
  texto: "mx-auto w-full max-w-3xl px-5 sm:px-8",
} as const;

/**
 * A caixa que alinha o site inteiro. Header, rodapé e páginas usam este
 * componente, então logo, conteúdo e rodapé começam na mesma coluna.
 */
export function Container({
  children,
  className,
  largura = "padrao",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  largura?: keyof typeof LARGURAS;
  as?: ElementType;
}) {
  return <Tag className={`${LARGURAS[largura]} ${className ?? ""}`}>{children}</Tag>;
}
