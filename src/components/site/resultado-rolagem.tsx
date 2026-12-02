"use client";

import { useTranslations } from "next-intl";
import { Dices } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { D20MarcaDagua } from "@/components/site/d20-marca-dagua";
import type { Rolagem } from "@/lib/suplementos/dados";

/**
 * O resultado da rolagem, em destaque, por cima da página.
 *
 * O problema que resolve: o resultado existia só como um selo de 44px no
 * cabeçalho da tabela mais a linha acesa no corpo dela. Numa tabela d100 a
 * linha sorteada pode estar a mil pixels de distância, e quem rola "tudo"
 * recebe vários resultados espalhados por abas diferentes — nenhum deles na
 * tela ao mesmo tempo. Ler o que saiu virava trabalho.
 *
 * **A decisão difícil aqui é a frequência.** Rolar tabela é das coisas que
 * mais se repete nesta página: um mestre preparando sessão rola dezenas de
 * vezes seguidas. Pela regra de frequência, pôr um modal no caminho de uma
 * ação dessas é exatamente o erro — cada rolagem passaria a custar um
 * descarte, e a interface ficaria mais lenta quanto mais a pessoa a usa.
 *
 * Por isso este pop-up tem o botão de **rolar de novo dentro dele**. O laço
 * de repetição acontece sem fechar nada: rola, lê, rola de novo. Fechar é o
 * que se faz no fim, uma vez, não entre uma rolagem e outra. A tabela
 * continua atrás com a linha acesa, então nada do que havia antes se perdeu
 * — isto é uma camada de leitura, não o novo caminho obrigatório.
 *
 * O número é a única coisa em âmbar: na paleta "luz de mesa" o resultado do
 * dado é o caso canônico de onde a luz cai. O texto do item fica em branco
 * quente porque é conteúdo, não realce.
 */
export function ResultadoRolagem({
  rolagens,
  aberto,
  aoFechar,
  aoRolarDeNovo,
}: {
  rolagens: Rolagem[];
  aberto: boolean;
  aoFechar: () => void;
  /** Repete a mesma origem da rolagem (uma tabela, ou "tudo"). */
  aoRolarDeNovo: () => void;
}) {
  const t = useTranslations("Suplementos");

  // Conta as raízes, não o total com aninhadas: "saiu nas 3 tabelas" se
  // refere ao que a pessoa mandou rolar, não ao que isso desencadeou.
  const quantas = rolagens.length;

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      {/*
        Três faixas: título fixo, lista que rola, botão fixo.

        Não é enfeite de layout. O suplemento de Vampiro tem 28 tabelas
        raiz, e "Rolar tudo" ali produzia um diálogo de 1704px numa tela de
        768 — ancorado pelo centro, ele nascia com o topo em -1243px, então
        o título e os primeiros resultados ficavam ACIMA da tela, sem como
        chegar neles: o `overflow-hidden` que segura a marca d'água também
        impedia rolar.

        Com o teto em 85svh (`svh`, não `vh`: a barra do navegador no
        celular come o resto), quem rola é só a lista. O título diz quantas
        saíram e o botão de repetir fica sempre ao alcance do polegar, que é
        o que mantém o laço "rola, lê, rola de novo" barato mesmo com 28
        resultados.
      */}
      <DialogContent
        closeLabel={t("resultadoFechar")}
        // Sem `textura-grao` aqui, e a razão merece registro: ela é classe
        // CSS simples, fora de `@layer`, e define `position: relative`.
        // CSS sem camada vence QUALQUER utilitário do Tailwind, então ela
        // derrubava o `fixed` da base do diálogo. Com `position: relative`,
        // o `top-1/2` passou a resolver contra o pai estático e o painel
        // nascia com o título acima da tela, fora de alcance. A marca
        // d'água do d20 já dá a assinatura aqui; o grão não vale o preço.
        //
        // `sm:max-w-lg` precisa do prefixo: sem ele o `sm:max-w-sm` da base
        // ganha e o painel fica estreito demais pra 28 resultados.
        className="flex max-h-[85svh] flex-col overflow-hidden sm:max-w-lg"
      >
        <D20MarcaDagua className="pointer-events-none absolute -right-20 -top-20 -z-10 size-72 text-secondary/[0.06]" />

        <DialogTitle className="titulo-display shrink-0 pr-10 text-lg">
          {t("resultadoTitulo", { n: quantas })}
        </DialogTitle>

        {/* `-mx-1 px-1`: dá folga lateral pro anel de foco dos itens não
            ser cortado pela borda da área de rolagem. */}
        <ol className="-mx-1 mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
          {rolagens.map((r, i) => (
            <ItemResultado key={i} rolagem={r} unico={quantas === 1} />
          ))}
        </ol>

        {/* O botão de repetir mora aqui dentro: é o que impede o pop-up de
            virar pedágio numa ação que se repete dezenas de vezes. */}
        <button
          type="button"
          onClick={aoRolarDeNovo}
          className="mt-5 inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-marca px-4 py-2.5 text-sm font-medium transition-transform duration-[--dur-toque] ease-[--ease-suave] hover:scale-[1.02] active:scale-95"
        >
          <Dices className="size-4" aria-hidden />
          {t("rolarDeNovo")}
        </button>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Uma rolagem e o que ela desencadeou.
 *
 * Com uma tabela só, o número vem grande — é o assunto da tela. Com várias,
 * ele encolhe e vira marcador de linha: o assunto passa a ser a lista, e
 * sete números gigantes empilhados não deixariam ler nenhum.
 */
function ItemResultado({ rolagem, unico, nivel = 0 }: { rolagem: Rolagem; unico: boolean; nivel?: number }) {
  const t = useTranslations("Suplementos");
  const grande = unico && nivel === 0;

  return (
    <li style={nivel > 0 ? { marginInlineStart: "0.75rem" } : undefined}>
      <div
        className={`flex gap-3 ${nivel > 0 ? "border-l border-border/60 pl-3" : ""} ${
          grande ? "flex-col items-start sm:flex-row sm:items-center" : "items-start"
        }`}
      >
        <span
          className={`resultado-entra flex shrink-0 items-center justify-center rounded-xl border border-primary/50 bg-primary/10 font-heading font-bold tabular-nums text-primary ${
            grande
              ? "size-16 text-3xl shadow-[0_0_32px_-8px_color-mix(in_oklch,var(--qd-primaria)_70%,transparent)]"
              : "size-9 text-sm"
          }`}
        >
          {rolagem.valor}
        </span>

        <div className="min-w-0 flex-1">
          {/* O título da tabela some quando é uma só: ele já está no palco
              atrás do pop-up, e repetir rouba espaço do que importa. */}
          {!grande && <p className="text-xs text-muted-foreground">{rolagem.tabelaTitulo}</p>}
          {rolagem.item ? (
            <p className={grande ? "text-lg leading-snug text-foreground" : "text-sm leading-snug text-foreground"}>
              {rolagem.item.valores.join(" — ")}
            </p>
          ) : (
            <p className="text-sm text-alerta">{t("resultadoVazio")}</p>
          )}
        </div>
      </div>

      {rolagem.aninhadas.length > 0 && (
        <ol className="mt-3 space-y-3">
          {rolagem.aninhadas.map((a, i) => (
            <ItemResultado key={i} rolagem={a} unico={false} nivel={nivel + 1} />
          ))}
        </ol>
      )}
    </li>
  );
}
