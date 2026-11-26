"use client";

import { useEffect, useRef } from "react";

/**
 * A luz da marca seguindo o ponteiro, com amortecimento.
 *
 * Fica dentro de um pai `relative` e escuta o ponteiro nele — mesmo padrão
 * do `BrilhoCursor` dos cards, mas em escala de cena, não de cartão.
 *
 * O amortecimento não é enfeite. Posição colada no cursor 1:1 lê como
 * artificial: falta inércia, e o olho percebe que aquilo é um valor sendo
 * copiado, não uma luz com massa. Aqui cada quadro anda uma fração do
 * caminho até o alvo (interpolação simples, que é a mola do pobre), então
 * a luz chega atrasada e desacelera sozinha ao parar.
 *
 * Só com ponteiro fino: em tela de toque não há cursor pra seguir, e o
 * `pointermove` de um dedo faria a luz saltar. Com movimento reduzido nem
 * liga — fica no enquadramento parado, que já é o pensado.
 */
export function LuzQueSegue({ forca = 0.08 }: { forca?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const pai = el?.parentElement;
    if (!el || !pai) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Começa no enquadramento padrão pra luz não dar um salto no primeiro
    // movimento do mouse.
    let alvoX = 22;
    let alvoY = 38;
    let x = alvoX;
    let y = alvoY;
    let quadro = 0;
    let vivo = false;

    function mover(e: PointerEvent) {
      if (e.pointerType !== "mouse" || !pai) return;
      const r = pai.getBoundingClientRect();
      alvoX = ((e.clientX - r.left) / r.width) * 100;
      alvoY = ((e.clientY - r.top) / r.height) * 100;
      if (!vivo) {
        vivo = true;
        quadro = requestAnimationFrame(passo);
      }
    }

    function passo() {
      x += (alvoX - x) * forca;
      y += (alvoY - y) * forca;
      pai?.style.setProperty("--luz-x", `${x.toFixed(2)}%`);
      pai?.style.setProperty("--luz-y", `${y.toFixed(2)}%`);

      // Para o laço quando já chegou: rAF rodando à toa é bateria gasta à
      // toa, e isto fica no topo de toda visita.
      if (Math.abs(alvoX - x) < 0.05 && Math.abs(alvoY - y) < 0.05) {
        vivo = false;
        return;
      }
      quadro = requestAnimationFrame(passo);
    }

    pai.addEventListener("pointermove", mover, { passive: true });
    return () => {
      pai.removeEventListener("pointermove", mover);
      cancelAnimationFrame(quadro);
    };
  }, [forca]);

  // Só existe pra achar o pai e carregar a classe da luz.
  return <span ref={ref} aria-hidden className="luz-ponteiro pointer-events-none absolute inset-0 -z-10" />;
}
