import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { BrilhoCursor } from "@/components/site/brilho-cursor";

/** Número estável entre 0 e 1 a partir de um texto — mesma capa pro mesmo item, sempre. */
function semente(texto: string) {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) % 100000;
  return h / 100000;
}

/** Tramas disponíveis. A escolha é por TIPO de conteúdo, não por sorteio. */
export type TramaCapa = "hex" | "hex-grande" | "losango" | "grade";

/**
 * Fundo de quando não há imagem.
 *
 * A versão anterior sorteava tudo pela chave do item, mas girava a matiz em
 * apenas 60° e usava o mesmo ícone pra todo mundo. Resultado: numa grade de
 * seis suplementos saíam seis retângulos roxos iguais, e o olho não tinha
 * onde pousar.
 *
 * Cor não resolve isso. Na paleta "luz de mesa" sobrou ainda menos espaço:
 * o âmbar é a LUZ e está reservado pra ação, o roxo é a SOMBRA e é o fundo
 * de todo card. Variar matiz aqui ou repinta tudo de roxo igual, ou rouba
 * o âmbar de quem precisa dele. Então a diferença vem de onde ela pode vir
 * sem custo nenhum de identidade:
 *
 *   · o ÍCONE, que agora é do tipo do conteúdo — mapa não parece tabela
 *   · a TRAMA, idem: grade pra mapa, hexágono pra tabela, losango pra arte
 *   · a COMPOSIÇÃO, com ângulo e clarão variando muito mais do que antes
 *   · o VALOR, porque claro e escuro separam tão bem quanto matiz
 */
export function FundoSemImagem({
  icone: Icone,
  chave = "",
  trama: tramaPedida,
}: {
  icone?: LucideIcon;
  chave?: string;
  trama?: TramaCapa;
}) {
  const s = semente(chave);
  // Ângulo em toda a volta, não num arco de 140°.
  const angulo = Math.round(s * 360);
  const matiz = Math.round(s * 34) - 17;
  // Escuridão por item: duas capas do mesmo tipo não saem no mesmo tom.
  const peso = 38 + Math.round(s * 34);
  const trama: TramaCapa = tramaPedida ?? (s > 0.66 ? "losango" : s > 0.33 ? "hex-grande" : "hex");

  const PADROES: Record<string, string> = {
    hex: "%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='69' viewBox='0 0 80 92'%3E%3Cpath d='M40 0 L80 23 V69 L40 92 L0 69 V23 Z' fill='none' stroke='%23F5F5FA' stroke-width='1.5' opacity='0.16'/%3E%3C/svg%3E",
    "hex-grande":
      "%3Csvg xmlns='http://www.w3.org/2000/svg' width='110' height='126' viewBox='0 0 80 92'%3E%3Cpath d='M40 0 L80 23 V69 L40 92 L0 69 V23 Z' fill='none' stroke='%23F5F5FA' stroke-width='1' opacity='0.2'/%3E%3C/svg%3E",
    losango:
      "%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cpath d='M24 2 L46 24 L24 46 L2 24 Z' fill='none' stroke='%23F5F5FA' stroke-width='1.2' opacity='0.14'/%3E%3C/svg%3E",
    /* Grade de mapa de batalha: é a trama de mapa e de módulo de VTT. */
    grade:
      "%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Cpath d='M0 0 H40 M0 20 H40 M0 0 V40 M20 0 V40' fill='none' stroke='%23F5F5FA' stroke-width='1' opacity='0.17'/%3E%3C/svg%3E",
  };

  // Qual quina o ícone ocupa, por item. Quatro posições já bastam pra duas
  // capas vizinhas do mesmo tipo não lerem como a mesma imagem.
  const quina = Math.round(s * 1000) % 4;
  const CANTOS = [
    "-right-[14%] -top-[12%]",
    "-bottom-[16%] -right-[10%]",
    "-bottom-[14%] -left-[12%]",
    "-left-[10%] -top-[14%]",
  ];
  const giro = Math.round(s * 50) - 25;

  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden"
      style={{
        /*
         * O gradiente ia do ÂMBAR ao roxo. Na doutrina da paleta isso é de
         * costas: capa de card é o objeto em que a luz bate, não a fonte
         * dela — e com nove cards na home isso punha nove retângulos
         * acesos disputando com o único botão que deveria brilhar.
         * Agora vai da superfície quente ao roxo: sombra, com temperatura.
         */
        backgroundImage: `linear-gradient(${angulo}deg, var(--qd-superficie-2), color-mix(in oklch, var(--qd-secundaria) ${peso}%, transparent))`,
        backgroundColor: "var(--qd-superficie-1)",
        filter: `hue-rotate(${matiz}deg)`,
      }}
    >
      {/* Trama numa camada própria: `backgroundImage` no mesmo elemento apagaria o gradiente. */}
      <div className="absolute inset-0" style={{ backgroundImage: `url("data:image/svg+xml,${PADROES[trama]}")` }} />
      {/* Clarão deslocado por item: dá volume e evita o aspecto de cor chapada. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${Math.round(45 + s * 45)}% ${Math.round(50 + s * 40)}% at ${Math.round(8 + s * 84)}% ${Math.round(6 + s * 78)}%, color-mix(in oklch, var(--qd-secundaria) ${Math.round(32 + s * 30)}%, transparent), transparent 70%)`,
        }}
      />
      {/*
        O ícone É a composição, não um adesivo no meio.
        
        Eram 40px centralizados, idênticos em posição e tamanho em todos os
        cards. Com um catálogo que hoje produz dois ícones pro conjunto
        inteiro, o visitante via três frascos iguais seguidos de cinco
        espadas iguais: nove retângulos que leem como um placeholder
        repetido. O argumento de que "o ícone diferencia" só vale se ele
        tiver tamanho pra ser a silhueta da peça.
        
        Agora ele vaza por uma das quatro quinas, girado, grande e em
        traço fino — vira forma, não emblema. Duas capas do mesmo tipo
        passam a ter composições diferentes mesmo com o mesmo desenho.
      */}
      {Icone && (
        <Icone
          strokeWidth={1}
          className={`absolute ${CANTOS[quina]} size-[78%] text-white/[0.09]`}
          style={{ transform: `rotate(${giro}deg)` }}
        />
      )}
      {/* O mesmo ícone pequeno e legível continua, pra dizer o tipo. Ele
          deixou de carregar a composição e passou a ser só a etiqueta. */}
      {Icone && (
        <Icone className="absolute bottom-3 right-3 size-5 text-white/55 drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]" />
      )}
    </div>
  );
}

/**
 * Card de mídia — base de evento e suplemento.
 *
 * Era arte em cima, texto embaixo, moldura em volta: a forma de card mais
 * usada do mundo, e o site inteiro usava ela. Agora a arte ocupa o card
 * todo e o texto DEITA sobre ela, num véu que escurece só a base. O card
 * deixa de ser uma caixa com uma foto dentro e passa a ser a própria peça.
 *
 * No hover quem responde é a LUZ, não a posição: a arte escala 1.05 e um
 * fio âmbar de 1px acende na borda. O card não sobe mais — card é visto
 * dezenas de vezes por sessão, e deslocar tudo a cada passada do mouse é
 * exatamente o movimento que a regra de frequência manda cortar.
 *
 * `destaque` (lista com um item só) vira horizontal a partir do `sm`.
 */
export function CardMidia({
  href,
  imagem,
  iconeSemImagem,
  tramaSemImagem,
  selosImagem,
  destaque = false,
  className,
  children,
}: {
  href: string;
  imagem: string | null;
  iconeSemImagem?: LucideIcon;
  /** Trama da capa gerada — vem do tipo do conteúdo, não de sorteio. */
  tramaSemImagem?: TramaCapa;
  /** Selos sobre a imagem, no canto superior. */
  selosImagem?: ReactNode;
  destaque?: boolean;
  /** Classes extras no card inteiro (ex.: apagar um evento já encerrado). */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      // `isolate` não é enfeite: sem ele o card é `relative` com z-index
      // auto, que NÃO cria contexto de empilhamento — então o `z-10` do
      // bloco de texto aqui dentro escapava e pintava por cima de tudo que
      // estivesse fora do card. Foi assim que as setas do carrossel
      // pararam de receber clique: quem estava no ponto era o texto do
      // card atrás delas.
      className={`group fio-aceso relative isolate flex h-full overflow-hidden rounded-2xl bg-superficie ${
        // Mesma altura mínima nos dois: o destaque em 26rem contra 22rem
        // dos vizinhos desalinhava a fileira e abria buraco na grade.
        "min-h-[22rem] flex-col"
      } ${className ?? ""}`}
    >
      {/* A arte é o card, não um bloco dentro dele — inclusive no destaque.
          Ali ela ocupava só metade e a outra metade ficava escura e vazia:
          ao lado dos cards sangrados, lia como buraco no layout. */}
      <div className="absolute inset-0">
        {imagem ? (
          <Image
            src={imagem}
            alt=""
            fill
            className="object-cover transition-transform duration-500 ease-[--ease-suave] group-hover:scale-105"
            sizes={destaque ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw"}
          />
        ) : (
          <FundoSemImagem icone={iconeSemImagem} chave={href} trama={tramaSemImagem} />
        )}
        {/* Véu só onde o texto deita: escurecer a arte inteira pra
            "garantir" leitura devolve o card chapado que a gente acabou de
            tirar. No destaque o texto fica à esquerda, então o véu vem da
            esquerda. */}
        <div
          aria-hidden
          className={
            destaque
              ? "absolute inset-0 bg-gradient-to-r from-[var(--qd-fundo)] via-[color-mix(in_oklch,var(--qd-fundo)_78%,transparent)] to-transparent"
              : "absolute inset-0 bg-gradient-to-t from-[var(--qd-fundo)] via-[color-mix(in_oklch,var(--qd-fundo)_72%,transparent)] to-transparent"
          }
        />
        <BrilhoCursor cor="var(--qd-primaria)" />
      </div>

      {selosImagem && (
        <div className="absolute inset-x-4 top-4 z-20 flex flex-wrap justify-between gap-2">{selosImagem}</div>
      )}

      <div
        className={`relative z-10 flex flex-1 flex-col justify-end ${
          destaque ? "p-6 sm:max-w-[58%] sm:p-8" : "p-5"
        }`}
      >
        {children}
      </div>
    </Link>
  );
}
