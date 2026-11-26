"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * Arma a revelação por rolagem — uma vez por elemento, e só uma.
 *
 * Antes isto era CSS puro com `animation-timeline: view()`, o que tinha uma
 * qualidade real (nenhum JS, nada nunca preso invisível) e um defeito: a
 * linha do tempo de rolagem é reversível. Subindo a página, os cards
 * desapareciam e reapareciam, de novo e de novo. Revelação é um gesto de
 * chegada; repetida a cada sobe-e-desce vira tique.
 *
 * A garantia antiga continua de pé, por três motivos:
 *
 *  1. O conteúdo sai VISÍVEL do servidor. Quem esconde é a regra
 *     `[data-revelar-pronto]`, e esse atributo só existe depois que este
 *     efeito rodou — sem JS, sem hidratação, ou com erro no meio, nada é
 *     escondido e a página aparece inteira.
 *  2. Quem já está na tela quando é descoberto é marcado como visível na
 *     hora, sem transição. Não existe piscada de "apareceu, sumiu,
 *     apareceu" acima da dobra, e não se anima o que a pessoa já olhava.
 *  3. `prefers-reduced-motion` sai antes de tudo: nem arma.
 *
 * O `MutationObserver` não é zelo excessivo: o layout monta ANTES do
 * conteúdo da página chegar pelo streaming do RSC. Na primeira varredura a
 * lista vem vazia, e sem reagir ao DOM a revelação simplesmente nunca
 * acontecia — foi exatamente o que deu na primeira versão disto.
 */
export function RevelarAoEntrar() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A partir daqui a regra de esconder passa a valer.
    document.documentElement.setAttribute("data-revelar-pronto", "");

    const conhecidos = new WeakSet<Element>();

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.setAttribute("data-visivel", "");
          // Uma vez só: sai da lista assim que entra.
          observador.unobserve(entrada.target);
        }
      },
      // Começa um pouco antes de encostar na borda, pra o movimento terminar
      // quando o elemento já está confortavelmente na tela.
      { rootMargin: "0px 0px -12% 0px" },
    );

    function varrer() {
      const alvos = document.querySelectorAll<HTMLElement>(".revelar, .cascata > *");
      for (const alvo of alvos) {
        if (conhecidos.has(alvo) || alvo.hasAttribute("data-visivel")) continue;
        conhecidos.add(alvo);

        const caixa = alvo.getBoundingClientRect();
        // Retângulo zerado quer dizer que o layout ainda não assentou (a
        // varredura pode cair no quadro entre o elemento existir e ser
        // medido). Na dúvida, MOSTRA: o erro aceitável é aparecer sem
        // animar; o inaceitável é ficar escondido esperando um observador
        // que nunca vai disparar.
        const medido = caixa.height > 0 || caixa.width > 0;
        const naTela = caixa.top < window.innerHeight && caixa.bottom > 0;
        if (!medido || naTela) {
          alvo.setAttribute("data-visivel", "");
          continue;
        }
        observador.observe(alvo);
      }
    }

    varrer();

    // Conteúdo que chega depois (streaming, lista que carrega mais) precisa
    // entrar na conta. Uma varredura por quadro no máximo: mutação em lote
    // dispara o callback muitas vezes seguidas.
    let agendado = 0;
    const mutacoes = new MutationObserver(() => {
      if (agendado) return;
      agendado = requestAnimationFrame(() => {
        agendado = 0;
        varrer();
      });
    });
    mutacoes.observe(document.body, { childList: true, subtree: true });

    return () => {
      observador.disconnect();
      mutacoes.disconnect();
      if (agendado) cancelAnimationFrame(agendado);
    };
  }, [pathname]);

  return null;
}
