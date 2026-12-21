"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Publica o progresso da trilha (0 a 1) como `--trilha-p` no próprio
 * elemento. O CSS lê essa variável pra andar com o peão, desenhar o
 * caminho e acender cada casa.
 *
 * POR QUE EM JAVASCRIPT, depois de eu ter escrito que não precisava
 *
 * A primeira versão usava `animation-timeline: view()`, que é o mesmo
 * mecanismo do parallax do herói. Dois problemas, nenhum dos dois
 * aparece como erro no console:
 *
 * 1. O peão é um `<g>` dentro de `<svg>`. `view()` anônimo exige que o
 *    elemento tenha caixa de layout no container de rolagem, e elemento
 *    de SVG não tem — o navegador descarta a animação calado. Trocar por
 *    linha do tempo NOMEADA na div faz a animação prender de verdade
 *    (`getAnimations()` passa a devolver 1), mas o compositor nunca a
 *    avança: medido na tela, o peão ficava fixo em 518,328 com a página
 *    rolando 1300px por baixo dele.
 * 2. `animation-timeline` não existe no Safari nem no Firefox. Mesmo que
 *    funcionasse no Chrome, a trilha estaria parada pra boa parte de quem
 *    chega pelo Instagram, que é iPhone.
 *
 * Trinta linhas de JavaScript que funcionam valem mais que uma pureza
 * que não anda. O custo é um listener de scroll com rAF — o mesmo padrão
 * que o site já usa em outros lugares.
 */
export function TrilhaPalco({ children, className }: { children: ReactNode; className?: string }) {
  const palco = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const alvo = palco.current;
    if (!alvo) return;

    // Quem pediu menos movimento recebe a trilha pronta: caminho inteiro
    // desenhado, as quatro casas acesas, peão no fim. O conteúdo é o mesmo.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      alvo.style.setProperty("--trilha-p", "1");
      return;
    }

    let pedido = 0;

    const medir = () => {
      pedido = 0;
      const r = alvo.getBoundingClientRect();
      const vh = window.innerHeight;
      // Começa quando o topo do tabuleiro cruza 75% da tela e só termina
      // quando ele está saindo por cima. A primeira faixa que escrevi era
      // curta demais: o peão chegava ao fim antes de o tabuleiro estar
      // centrado, ou seja, a caminhada acabava antes de a pessoa olhar.
      const bruto = (vh * 0.75 - r.top) / (r.height + vh * 0.35);
      alvo.style.setProperty("--trilha-p", String(Math.min(1, Math.max(0, bruto))));
    };

    const agendar = () => {
      if (pedido) return;
      pedido = requestAnimationFrame(medir);
    };

    medir();
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      if (pedido) cancelAnimationFrame(pedido);
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
    };
  }, []);

  return (
    <div ref={palco} className={className}>
      {children}
    </div>
  );
}
