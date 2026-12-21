"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Revela o conteúdo (fade + subida curta) quando ele entra na tela —
 * uma vez, e só uma.
 *
 * Três versões e dois erros valem o comentário:
 *
 * 1. `animation-timeline: view()`, CSS puro. Qualidade real: zero JS, nada
 *    nunca preso invisível. Defeito que só aparece usando: linha do tempo
 *    de rolagem é REVERSÍVEL, então subir a página desfazia a entrada e os
 *    blocos piscavam a cada passada.
 *
 * 2. Um componente global varrendo o documento e pondo atributo nos nós por
 *    fora do React. Funcionava na aparência e estava errado por baixo: o
 *    conteúdo da página chega por streaming DEPOIS do layout montar, então
 *    eu mexia em nós que o React ainda ia hidratar, e ele reclamava de
 *    atributo que não estava na árvore dele. Mexer no DOM que o React
 *    possui é dele, não meu.
 *
 * 3. Esta. O estado é do componente, o atributo é renderizado pelo React, e
 *    o observador olha só o próprio elemento. Sem varredura global, sem
 *    MutationObserver, sem corrida com a hidratação.
 *
 * A rede de segurança continua: o estado nasce `null`, que é exatamente o
 * que o servidor renderiza, e só vira `escondido` depois do efeito. Sem JS,
 * sem hidratação, ou com movimento reduzido, não existe atributo nenhum e o
 * CSS não esconde nada.
 *
 * Os filhos NÃO entram em cascata junto. Duas camadas de entrada no mesmo
 * container — o bloco aparecendo e os cards aparecendo dentro dele — é o
 * erro que a regra "uma entrada por container" descreve: se o painel
 * desliza, o conteúdo já está lá.
 */
export function Reveal({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  /** Pra seção poder ser destino de âncora (`#duvidas`, por exemplo). */
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"escondido" | "visivel" | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const caixa = el.getBoundingClientRect();
    // Retângulo zerado quer dizer layout ainda não assentado. Na dúvida,
    // MOSTRA: o erro aceitável é aparecer sem animar; o inaceitável é ficar
    // escondido esperando um observador que nunca dispara.
    const medido = caixa.height > 0 || caixa.width > 0;
    const naTela = caixa.top < window.innerHeight && caixa.bottom > 0;
    if (!medido || naTela) {
      setEstado("visivel");
      return;
    }

    setEstado("escondido");

    let parada = 0;
    function mostrar() {
      setEstado("visivel");
      desligar();
    }
    function desligar() {
      observador.disconnect();
      window.removeEventListener("scroll", aoRolar);
      clearTimeout(parada);
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        if (!entradas[0]?.isIntersecting) return;
        mostrar();
      },
      // Entra um pouco antes de encostar na borda, pra o movimento acabar
      // com o bloco já confortavelmente na tela.
      { rootMargin: "0px 0px -12% 0px" },
    );
    observador.observe(el);

    /*
     * Rede de segurança pro arrasto rápido — e ela é necessária, não
     * paranoia.
     *
     * O IntersectionObserver só entrega callback quando a razão de
     * interseção CRUZA o limite num quadro medido. Num flick de celular a
     * página anda milhares de pixels entre dois quadros: o bloco estava
     * abaixo da dobra num, está acima dela no outro, a razão nunca saiu de
     * zero — e o callback simplesmente não vem. O bloco fica `escondido`
     * pra sempre, com opacidade 0, mesmo depois de a pessoa passar por ele.
     *
     * Foi exatamente o que aconteceu com o bloco de comunidade, que é o
     * alvo de conversão da home: rolando rápido até o fim, ele não existia.
     *
     * Então, quando a rolagem PARA, conferimos na mão. Um rect por pausa de
     * rolagem é barato, e a pergunta é a mais simples possível: ainda está
     * abaixo da dobra? Se não está, já deu as caras — mostra.
     */
    function conferir() {
      const r = el!.getBoundingClientRect();
      if (r.top >= window.innerHeight) return;
      mostrar();
    }
    function aoRolar() {
      clearTimeout(parada);
      // 60ms, não 120: num flick de celular a janela em que o bloco fica
      // invisível depois de já ter passado é exatamente esta espera.
      parada = window.setTimeout(conferir, 60);
    }
    window.addEventListener("scroll", aoRolar, { passive: true });

    return desligar;
  }, []);

  return (
    <div id={id} ref={ref} data-revelar={estado ?? undefined} className={`revelar ${className ?? ""}`}>
      {children}
    </div>
  );
}
