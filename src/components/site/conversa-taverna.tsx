"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Fala = { de?: string; eu?: boolean; texto: string };

/** Quanto tempo o balãozinho de "digitando" fica antes da fala aparecer. */
const DIGITANDO_MS = 900;
/** Respiro entre uma fala e o "digitando" da próxima. */
const ENTRE_FALAS_MS = 650;

/**
 * A conversa do grupo, escrevendo-se sozinha quando a seção entra na tela.
 *
 * O bloco da comunidade pede que a pessoa entregue o próprio telefone a um
 * grupo de desconhecidos. Ele já dizia o que tem lá dentro e já mostrava a
 * cara de quem atende — faltava mostrar COMO É lá dentro. Três linhas de
 * conversa fazem isso melhor que qualquer frase sobre a conversa.
 *
 * A terceira fala é de propósito a pergunta que trava o iniciante ("nunca
 * joguei, posso entrar?") e a quarta é a resposta. Quem chega do Instagram
 * sem nunca ter jogado vê a própria dúvida ser respondida antes de clicar.
 *
 * Nada aqui é dado real do grupo: é uma amostra escrita, nos arquivos de
 * mensagem como todo texto do site. Não lê conversa de ninguém.
 */
export function ConversaTaverna() {
  const t = useTranslations("Home.comunidade.conversa");
  const falas = t.raw("falas") as Fala[];

  // Quantas falas já apareceram, e se o "digitando" da próxima está no ar.
  const [visiveis, setVisiveis] = useState(0);
  const [digitando, setDigitando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const alvo = caixa.current;
    if (!alvo) return;

    // Quem pediu menos movimento recebe a conversa inteira, de uma vez.
    // A informação é o conteúdo das falas, não a animação delas.
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (semMovimento) {
      setVisiveis(falas.length);
      return;
    }

    let parado = false;
    const tempos: ReturnType<typeof setTimeout>[] = [];

    const tocar = (i: number) => {
      if (parado || i >= falas.length) {
        setDigitando(false);
        return;
      }
      setDigitando(true);
      tempos.push(
        setTimeout(() => {
          if (parado) return;
          setDigitando(false);
          setVisiveis(i + 1);
          tempos.push(setTimeout(() => tocar(i + 1), ENTRE_FALAS_MS));
        }, DIGITANDO_MS),
      );
    };

    const observador = new IntersectionObserver(
      (entradas) => {
        if (!entradas[0].isIntersecting) return;
        // Uma vez só: a conversa não se repete a cada ida e volta da rolagem.
        observador.disconnect();
        tocar(0);
      },
      { threshold: 0.35 },
    );
    observador.observe(alvo);

    return () => {
      parado = true;
      observador.disconnect();
      tempos.forEach(clearTimeout);
    };
  }, [falas]);

  return (
    <div
      ref={caixa}
      className="conversa w-full max-w-sm overflow-hidden rounded-2xl border border-border/70 bg-[var(--qd-fundo)]"
    >
      <div className="flex items-center gap-3 border-b border-border/60 bg-superficie px-4 py-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary font-heading text-sm font-bold text-primary-foreground">
          5D
        </span>
        <span className="min-w-0 text-sm leading-tight">
          <span className="block truncate font-semibold text-foreground">{t("grupo")}</span>
          <span className="block truncate text-xs text-muted-foreground">{t("presenca")}</span>
        </span>
      </div>

      {/*
        `min-h` fixo: sem ele o painel cresce a cada fala e empurra o resto
        da página quatro vezes seguidas enquanto a pessoa lê.
      */}
      <div className="flex min-h-[19rem] flex-col justify-end gap-2 p-4">
        {falas.slice(0, visiveis).map((fala, i) => (
          <div
            key={i}
            className={`conversa-balao max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
              fala.eu
                ? "self-end rounded-br-sm bg-primary/15 text-foreground"
                : "self-start rounded-bl-sm bg-superficie text-foreground/90"
            }`}
          >
            {fala.de ? (
              <span className="mb-0.5 block text-xs font-semibold text-primary">{fala.de}</span>
            ) : null}
            {fala.texto}
          </div>
        ))}

        {digitando ? (
          <div
            className={`conversa-balao flex gap-1 rounded-2xl bg-superficie px-3 py-3 ${
              falas[visiveis]?.eu ? "self-end" : "self-start"
            }`}
            aria-label="digitando"
          >
            <i className="conversa-ponto" />
            <i className="conversa-ponto" />
            <i className="conversa-ponto" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
