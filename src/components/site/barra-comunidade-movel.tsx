"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * A barra de conversão do celular, que só existe depois que o herói sai.
 *
 * O problema que ela resolve: a home tem 7.100px de altura num telefone, e a
 * única porta pro grupo de WhatsApp ficava no topo e no fim. Quem rolou
 * metade da página — ou seja, quem estava mais interessado, não menos —
 * precisava escolher entre voltar ao topo ou rolar até o rodapé pra agir.
 *
 * Por que não a `BarraAcaoMovel` que já existe: aquela é fixa desde o
 * primeiro quadro, e aqui ela ficaria colada embaixo do próprio botão do
 * herói, mostrando a mesma ação duas vezes na mesma tela. Esta espera o
 * herói passar.
 *
 * Três decisões que sustentam isso:
 *
 * 1. **O gatilho é o herói, não uma distância em pixels.** Um
 *    `IntersectionObserver` no elemento que o pai aponta — `observar` — e
 *    não um `scrollY > 600`, que quebraria na primeira vez que o herói
 *    mudasse de altura.
 * 2. **Ela nasce fora da tela e desliza.** `translate-y-full` pra
 *    `translate-y-0`: algo que aparece do nada no pé da tela parece erro de
 *    renderização, não interface. A saída é mais curta que a entrada,
 *    porque quem está voltando pro topo já decidiu que não quer isto agora.
 * 3. **Só no celular.** No desktop a página inteira cabe em menos rolagem e
 *    o cabeçalho fixo já carrega o "Entrar" — uma barra fixa ali seria só
 *    perda de área útil.
 */
export function BarraComunidadeMovel({ observar, children }: { observar: string; children: ReactNode }) {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    let observador: IntersectionObserver | null = null;
    let parada = 0;
    let aoRolar: (() => void) | null = null;
    let conferirRef: (() => void) | null = null;

    /**
     * A verdade: o herói ainda está na tela?
     *
     * Lê o retângulo em vez de confiar só no observador. É a mesma lição do
     * `reveal.tsx`: o `IntersectionObserver` só entrega callback quando a
     * razão CRUZA o limite num quadro medido, e num arrasto rápido de
     * celular a página pula o trecho inteiro entre dois quadros — a barra
     * ficaria pendurada em cima do próprio herói, ou não apareceria nunca.
     */
    function ligar(el: Element) {
      const conferir = () => {
        const r = el.getBoundingClientRect();
        setVisivel(r.bottom <= 0 || r.top >= window.innerHeight);
      };
      conferirRef = conferir;
      conferir();

      // O observador é o caminho barato (nenhum trabalho enquanto nada
      // cruza a borda); o `scroll` é a rede que garante o estado certo
      // quando a rolagem para, custando um rect por pausa.
      if (typeof IntersectionObserver !== "undefined") {
        observador = new IntersectionObserver(
          (entradas) => entradas[0] && setVisivel(!entradas[0].isIntersecting),
          { threshold: 0 },
        );
        observador.observe(el);
      }

      aoRolar = () => {
        clearTimeout(parada);
        parada = window.setTimeout(conferir, 60);
      };
      window.addEventListener("scroll", aoRolar, { passive: true });
      window.addEventListener("resize", conferir);
    }

    function desligar() {
      observador?.disconnect();
      if (aoRolar) window.removeEventListener("scroll", aoRolar);
      if (conferirRef) window.removeEventListener("resize", conferirRef);
      clearTimeout(parada);
    }

    /*
     * O alvo pode ainda não existir.
     *
     * Esta barra é um Client Component e o herói chega por streaming do
     * RSC: na primeira passada do efeito, `querySelector("#heroi")` volta
     * nulo com frequência. A versão anterior desistia ali e a barra ficava
     * presa no estado inicial pra sempre — ou escondida a página toda, ou
     * pendurada em cima do próprio herói, dependendo de quem ganhou a
     * corrida. Mesma família de bug do `reveal.tsx`, por outro caminho.
     *
     * Então procura de novo a cada quadro, por no máximo ~2s. Se depois
     * disso o alvo não apareceu, ele não existe e a barra simplesmente não
     * aparece — que é o padrão seguro.
     */
    let alvo = document.querySelector(observar);
    let tentativas = 0;
    let quadro = 0;
    let desmontado = false;

    if (!alvo) {
      const procurar = () => {
        if (desmontado) return;
        alvo = document.querySelector(observar);
        if (alvo) {
          ligar(alvo);
          return;
        }
        if (++tentativas < 120) quadro = requestAnimationFrame(procurar);
      };
      quadro = requestAnimationFrame(procurar);
      return () => {
        desmontado = true;
        cancelAnimationFrame(quadro);
        desligar();
      };
    }

    ligar(alvo);
    return desligar;
  }, [observar]);

  return (
    <div
      // `aria-hidden` enquanto escondida: ela duplica uma ação que já existe
      // na página, e um leitor de tela não deve encontrar o mesmo link duas
      // vezes só porque ele está visualmente fora da tela.
      aria-hidden={!visivel}
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/90 px-4 py-3 backdrop-blur-md transition-transform ease-[--ease-suave] sm:hidden ${
        visivel ? "translate-y-0 duration-[--dur-gaveta]" : "translate-y-full duration-[--dur-menu]"
      }`}
    >
      <div className="[&>*]:w-full">{children}</div>
    </div>
  );
}
