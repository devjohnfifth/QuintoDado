"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import simbolo5d from "@/assets/brand/logo-5d-simbolo.png";

/**
 * O d20 do herói — que sai do lugar quando o ponteiro entra.
 *
 * Em repouso ele é cenário: grande, parado no canto, atrás do texto. Assim
 * que o mouse entra no herói, ele ENCOLHE e vai pro cursor, tombando
 * enquanto se move. Quando o mouse sai, volta sozinho pro tamanho e pro
 * lugar de origem.
 *
 * Eram dois dados antes — um grande de cenário e outro seguindo o
 * ponteiro. Dois do mesmo objeto na mesma tela é ruído: o olho não sabe
 * qual é o assunto. Um só, que se desloca, conta uma história.
 *
 * Três decisões que sustentam isso:
 *
 * 1. Tudo é UM transform. O elemento mora no lugar e no tamanho de origem
 *    pelo CSS; seguir o cursor é `translate` + `scale` por cima. Voltar é
 *    só remover o transform. Animar `width`/`height` custaria layout a
 *    cada quadro; `transform` roda no compositor.
 *
 * 2. A posição é AMORTECIDA. Cada quadro anda uma fração do caminho até o
 *    cursor, então o dado chega atrasado e tem peso. Grudado 1:1 viraria
 *    cursor customizado, que é o truque de galeria que atrapalha quem usa.
 *
 * 3. O giro vem do MOVIMENTO, não de um laço. Ele tomba na proporção da
 *    distância percorrida e para quando o mouse para — como dado que rola
 *    e assenta. Rotação eterna no fundo é ruído que cansa sem ninguém
 *    saber por quê.
 *
 * Só com ponteiro fino: em tela de toque não existe cursor pra seguir, e
 * lá ele fica sendo só o cenário. Com movimento reduzido, idem.
 */
export function DadoQueSegue({
  forca = 0.09,
  /** Quanto ele encolhe ao virar cursor. */
  escalaPerseguindo = 0.3,
  className,
}: {
  forca?: number;
  escalaPerseguindo?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const pai = el?.parentElement;
    if (!el || !pai) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let alvoX = 0;
    let alvoY = 0;
    let x = 0;
    let y = 0;
    let giro = 0;
    let perseguindo = false;
    let vivo = false;
    let quadro = 0;

    /** Centro do dado em repouso, em coordenadas do herói. */
    function casa() {
      const r = el!.getBoundingClientRect();
      const rp = pai!.getBoundingClientRect();
      // Sem o transform atual: o rect já vem transformado, então desconta.
      return {
        cx: r.left - rp.left + r.width / 2 - x,
        cy: r.top - rp.top + r.height / 2 - y,
      };
    }

    function mover(e: PointerEvent) {
      if (e.pointerType !== "mouse" || !pai) return;
      const rp = pai.getBoundingClientRect();
      const base = casa();
      alvoX = e.clientX - rp.left - base.cx;
      alvoY = e.clientY - rp.top - base.cy;

      if (!perseguindo) {
        perseguindo = true;
        // Enquanto persegue, quem manda é o rAF: transição CSS no meio
        // brigaria com ele e o dado ficaria elástico.
        el!.style.transition = "none";
      }
      if (!vivo) {
        vivo = true;
        quadro = requestAnimationFrame(passo);
      }
    }

    function passo() {
      const dx = (alvoX - x) * forca;
      const dy = (alvoY - y) * forca;
      x += dx;
      y += dy;
      giro += Math.hypot(dx, dy) * 0.5;

      // Transform direto no elemento, não variável CSS no pai: mexer numa
      // custom property do pai recalcula o estilo de todos os filhos.
      el!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${giro.toFixed(2)}deg) scale(${escalaPerseguindo})`;

      if (Math.abs(alvoX - x) < 0.1 && Math.abs(alvoY - y) < 0.1) {
        vivo = false;
        return;
      }
      quadro = requestAnimationFrame(passo);
    }

    function voltar() {
      if (!el) return;
      perseguindo = false;
      vivo = false;
      cancelAnimationFrame(quadro);
      x = 0;
      y = 0;
      /*
       * A volta é do CSS, não do rAF: é um movimento com início e fim
       * conhecidos, e transição é mais barata e interrompível.
       *
       * E o dado volta APRUMADO. Antes ele mantinha o giro acumulado, pra
       * "assentar onde parou" — o que soava bem no papel e na tela deixava
       * o hexágono tombado num ângulo qualquer, que é justamente a posição
       * em que ele não encaixa com nada ao redor. Em repouso ele é peça de
       * composição, e peça de composição tem um prumo.
       *
       * Não volta pra `0` cru: giro vira o múltiplo de 360° mais próximo.
       * Visualmente é idêntico a zero, mas o caminho é o curto — depois de
       * duas voltas e meia, ir a `0` desenrolaria 900° de rebobinada, que é
       * animação punindo quem mexeu o mouse. Assim ele completa ou desfaz
       * no máximo meia volta e assenta no lugar certo.
       */
      giro = Math.round(giro / 360) * 360;
      el.style.transition = "transform 900ms var(--ease-suave)";
      el.style.transform = `translate3d(0,0,0) rotate(${giro}deg) scale(1)`;
    }

    pai.addEventListener("pointermove", mover, { passive: true });
    pai.addEventListener("pointerleave", voltar);
    return () => {
      pai.removeEventListener("pointermove", mover);
      pai.removeEventListener("pointerleave", voltar);
      cancelAnimationFrame(quadro);
    };
  }, [forca, escalaPerseguindo]);

  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute ${className ?? ""}`}>
      {/* O brilho é do próprio dado: ele carrega a luz que antes era um
          borrão solto, então o herói não perde o abajur. */}
      <div
        className="absolute inset-[-25%] rounded-full blur-3xl"
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in oklch, var(--qd-primaria) 18%, transparent), transparent 62%)",
        }}
      />

      <svg
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        className="relative size-full text-secondary/45"
      >
        {/* Véu primeiro, contorno depois: assim a aresta fica por cima e o
            dado tem corpo em vez de ser só arame.

            As linhas internas (face central e arestas até os vértices)
            saíram: elas cruzavam o monograma e a leitura virava uma
            disputa entre dois desenhos. Sobram o contorno e o símbolo —
            que é o que faz ler como dado com a marca gravada. */}
        <path
          d="M50 2 L91.6 26 V74 L50 98 L8.4 74 V26 Z"
          fill="color-mix(in oklch, var(--qd-fundo) 45%, transparent)"
          stroke="none"
        />
        <path d="M50 2 L91.6 26 V74 L50 98 L8.4 74 V26 Z" />
      </svg>

      {/*
        O monograma no meio do dado.

        É o símbolo recortado do logo — sem o quadrado de fundo, que fazia
        parecer adesivo colado, e já na mesma família de roxo do contorno.
        (Gerado de `logo-5d.png` pelo canal mínimo: o glifo é branco nos
        três canais, o fundo é saturado.)

        Sem as linhas internas, o centro geométrico do hexágono (50,50) é o
        centro de verdade — antes o alvo era o centroide da face
        triangular, em y≈55, e por isso a caixa ficava deslocada pra baixo.
      */}
      <div className="absolute left-1/2 top-1/2 h-[52%] w-[52%] -translate-x-1/2 -translate-y-1/2">
        {/* `opacity-55`, não 90. O d20 era o objeto mais saturado da tela, e o
            herói tem uma fotografia embaixo cuja única região legível é
            justamente a direita — onde ele estaciona. A doutrina também
            pesa: roxo é a SOMBRA e não compete com o h1. Em repouso ele é
            textura; quem olha de perto ainda lê o monograma. */}
        <Image src={simbolo5d} alt="" fill className="object-contain opacity-55" sizes="160px" />
      </div>
    </div>
  );
}
