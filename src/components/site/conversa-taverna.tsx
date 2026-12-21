"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import logo5d from "@/assets/brand/logo-5d.png";

type Fala = { de?: string; eu?: boolean; texto: string; hora: string };

/** Quanto tempo o balãozinho de "digitando" fica antes da fala aparecer. */
const DIGITANDO_MS = 900;
/** Respiro entre uma fala e o "digitando" da próxima. */
const ENTRE_FALAS_MS = 650;

/**
 * A cor do nome de cada pessoa no grupo, na ordem em que elas falam.
 *
 * No WhatsApp o nome de quem fala vem colorido, e a cor é fixa por pessoa:
 * é assim que se lê um grupo de canto de olho, sem soletrar o nome. Sem
 * isso a conversa vira um bloco monocromático que parece log de sistema.
 *
 * São as mesmas cores da cena: âmbar da marca, verde do mensageiro, azul e
 * rosa só pra desempatar se o grupo crescer. Fica aqui e não no arquivo de
 * mensagem porque é estilo, não texto — o inglês não traduz uma cor.
 */
const COR_DO_NOME = ["#ffcf7a", "#9fe3b4", "#8ec5ff", "#f3a8c9"] as const;

/**
 * A conversa do grupo, escrevendo-se sozinha quando a seção entra na tela.
 *
 * O bloco da comunidade pede que a pessoa entregue o próprio telefone a um
 * grupo de desconhecidos. Ele já dizia o que tem lá dentro e já mostrava a
 * cara de quem atende — faltava mostrar COMO É lá dentro. Quatro linhas de
 * conversa fazem isso melhor que qualquer frase sobre a conversa.
 *
 * A terceira fala é de propósito a pergunta que trava o iniciante ("nunca
 * joguei, posso entrar?") e a quarta é a resposta. Quem chega do Instagram
 * sem nunca ter jogado vê a própria dúvida ser respondida antes de clicar.
 *
 * POR QUE PARECE MESMO O WHATSAPP. A primeira versão era um painel na
 * paleta do site: bolhas âmbar e roxas, cantos do site, largura de card.
 * Correta e inútil — ninguém reconhecia aquilo como conversa, então a prova
 * não provava nada. Agora é um telefone: moldura, barra de status, cabeçalho
 * verde-escuro, papel de parede, balões verdes, tiques azuis e a barra de
 * digitar embaixo. Vertical e estreito, como um telefone é.
 *
 * Isso rompe de propósito a paleta "luz de mesa" — é a única coisa no site
 * que não é a mesa. Mas é a citação de um objeto que existe, como uma foto
 * de um celular seria: se as cores fossem as do site, não seria citação
 * nenhuma. Fica contido nesta caixa e não vaza pra lugar nenhum.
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

  // Cada pessoa fica com a mesma cor a conversa inteira, na ordem em que
  // entrou. Calculado sobre a lista toda — não sobre as já visíveis —, senão
  // a cor de alguém mudaria no meio da animação.
  const nomes = [...new Set(falas.filter((f) => f.de).map((f) => f.de!))];
  const corDe = (nome: string) => COR_DO_NOME[nomes.indexOf(nome) % COR_DO_NOME.length];

  // Quem está digitando agora: alimenta o "digitando…" do cabeçalho, igual
  // ao de verdade. Quando sou eu, o cabeçalho não muda — eu me vejo digitar.
  const proxima = falas[visiveis];
  const digitandoAlguem = digitando && proxima && !proxima.eu ? proxima.de : null;

  return (
    <div ref={caixa} className="zap">
      <div className="zap-tela">
        {/* Barra de status: hora, sinal, bateria. É ela que faz a moldura
            virar telefone — sem isso a caixa é só um card verde. */}
        <div aria-hidden className="zap-status">
          <span>{t("horaStatus")}</span>
          <span className="flex items-center gap-1">
            <svg viewBox="0 0 18 12" className="h-2.5 w-4 fill-current">
              <rect x="0" y="8" width="3" height="4" rx="0.6" />
              <rect x="5" y="5.5" width="3" height="6.5" rx="0.6" />
              <rect x="10" y="3" width="3" height="9" rx="0.6" />
              <rect x="15" y="0" width="3" height="12" rx="0.6" opacity="0.4" />
            </svg>
            <svg viewBox="0 0 24 12" className="h-2.5 w-4 fill-none stroke-current" strokeWidth="1.4">
              <rect x="0.7" y="1.7" width="18" height="8.6" rx="2.4" />
              <rect x="2.6" y="3.6" width="12" height="4.8" rx="1.2" className="fill-current stroke-none" />
              <path d="M21.4 4.6v2.8" strokeLinecap="round" />
            </svg>
          </span>
        </div>

        {/* Cabeçalho do grupo: foto, nome e quem está dentro — ou quem está
            digitando, que é o que o WhatsApp mostra no lugar. */}
        <div className="zap-cabecalho">
          <Image src={logo5d} alt="" className="size-9 shrink-0 rounded-full object-cover" sizes="36px" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[0.9375rem] font-semibold text-white">{t("grupo")}</span>
            <span className="block truncate text-[0.6875rem] text-[var(--zap-suave)]">
              {digitandoAlguem ? t("digitando", { quem: digitandoAlguem }) : t("presenca")}
            </span>
          </span>
        </div>

        {/*
          `justify-end` + altura fixa: a conversa cresce de baixo pra cima,
          como numa tela de verdade, e o painel não empurra a página quatro
          vezes enquanto a pessoa lê.
        */}
        <div className="zap-corpo">
          {falas.slice(0, visiveis).map((fala, i) => (
            <div key={i} className={`zap-balao ${fala.eu ? "zap-balao-eu" : ""}`}>
              {fala.de ? (
                <span className="mb-0.5 block text-[0.8125rem] font-semibold" style={{ color: corDe(fala.de) }}>
                  {fala.de}
                </span>
              ) : null}
              <span className="zap-texto">{fala.texto}</span>
              <span className="zap-hora">
                {fala.hora}
                {fala.eu ? (
                  <svg viewBox="0 0 20 12" aria-hidden className="ml-0.5 h-3 w-4 fill-none stroke-[#53bdeb]" strokeWidth="1.6">
                    <path d="M1.5 6.6 4.6 9.8 11 2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M8.2 9.3 8.6 9.8 15 2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </span>
            </div>
          ))}

          {digitando ? (
            <div className={`zap-balao zap-digitando ${proxima?.eu ? "zap-balao-eu" : ""}`} aria-label={t("digitandoCurto")}>
              <i className="conversa-ponto" />
              <i className="conversa-ponto" />
              <i className="conversa-ponto" />
            </div>
          ) : null}
        </div>

        {/* A barra de digitar. Não faz nada e não finge fazer: é cenário,
            como a barra de status. Sem ela a tela acaba no vazio e o
            telefone volta a parecer um card. */}
        <div aria-hidden className="zap-rodape">
          <span className="zap-campo">{t("campo")}</span>
          <span className="zap-enviar">
            <svg viewBox="0 0 24 24" className="size-4 fill-current">
              <path d="M2.3 21.3 23 12 2.3 2.7l-.1 7.2 14.8 2.1-14.8 2.1z" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
