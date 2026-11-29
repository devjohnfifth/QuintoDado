"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Trilha que começa alinhada ao título e corre até sair pela borda.
 *
 * Nasceu só com arraste e roda — o que deixa quem usa mouse sem saber que
 * existe mais conteúdo, e sem jeito óbvio de chegar nele. Agora tem setas
 * e uma barra de progresso: o gesto continua funcionando, mas não é mais
 * a única porta.
 *
 * As setas só aparecem quando há pra onde ir, e desaparecem no fim de cada
 * lado — seta apagada que não faz nada é pior que seta nenhuma. Em tela de
 * toque elas somem: lá o gesto é natural e o polegar cobre o botão.
 */
export function TrilhaSangrada({ children }: { children: ReactNode }) {
  const t = useTranslations("Home.eventos");
  const ref = useRef<HTMLUListElement>(null);
  const [temAntes, setTemAntes] = useState(false);
  const [temDepois, setTemDepois] = useState(false);
  const [progresso, setProgresso] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    function medir() {
      const e = ref.current;
      if (!e) return;
      const sobra = e.scrollWidth - e.clientWidth;
      setTemAntes(e.scrollLeft > 8);
      setTemDepois(e.scrollLeft < sobra - 8);
      setProgresso(sobra > 0 ? e.scrollLeft / sobra : 0);
    }

    medir();
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      el.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
    };
  }, []);

  function andar(direcao: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    // Um "passo" é a largura do primeiro item mais o vão — assim o clique
    // encaixa num card, em vez de parar no meio de um.
    const primeiro = el.firstElementChild as HTMLElement | null;
    const vao = parseFloat(getComputedStyle(el).columnGap || "20") || 20;
    const passo = (primeiro?.offsetWidth ?? el.clientWidth * 0.8) + vao;
    el.scrollBy({ left: passo * direcao, behavior: "smooth" });
  }

  const botao =
    "pointer-events-auto grid size-10 place-items-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur-md transition-[opacity,transform,border-color] duration-200 ease-[--ease-suave] hover:border-primary/50 hover:text-primary active:scale-[0.94]";

  return (
    <div className="relative">
      <ul
        ref={ref}
        className="sangria-alinhada trilha-sem-barra flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
      >
        {children}
      </ul>

      {/* Sobre a trilha, sem roubar o clique dos cards. */}
      {/* `z-20` acima do conteúdo dos cards. O `isolate` no card já conteria
          o z-index interno dele, mas controle de navegação que às vezes não
          recebe clique é o tipo de bug que volta — então aqui a camada é
          explícita. */}
      <div className="pointer-events-none absolute inset-y-0 right-4 z-20 hidden items-center gap-2 sm:flex lg:right-12 xl:right-16">
        <button
          type="button"
          aria-label={t("anterior")}
          onClick={() => andar(-1)}
          className={`${botao} ${temAntes ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={t("proximo")}
          onClick={() => andar(1)}
          className={`${botao} ${temDepois ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      {/* Barra de progresso: diz QUANTO falta, que é o que bolinha não diz
          quando a lista é longa. */}
      <div className="sangria-alinhada mt-5">
        <div className="h-px w-full max-w-sm overflow-hidden bg-border">
          <div
            className="h-full bg-primary transition-[width] duration-200 ease-[--ease-suave]"
            style={{ width: `${Math.max(12, progresso * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
