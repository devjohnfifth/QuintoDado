"use client";

import { useEffect } from "react";

/**
 * A única tela do site com texto fixo no JSX, e de propósito.
 *
 * `global-error` substitui o layout raiz inteiro quando ele próprio quebra —
 * é o que aparece quando nem o `IntlProvider` subiu. Chamar `useTranslations`
 * aqui dependeria justamente do que acabou de falhar, e o resultado seria uma
 * tela de erro que também dá erro. Fica em pt-BR mesmo quando o inglês
 * chegar: é melhor uma frase no idioma errado que tela branca.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  /*
   * Os valores de cor estão soltos aqui, e só aqui, de propósito: este
   * arquivo substitui o layout raiz quando ele próprio quebra, então não
   * dá pra contar com o globals.css ter carregado. São os mesmos da paleta
   * "luz de mesa" — se ela mudar, este arquivo muda junto, na mão.
   */
  return (
    <html lang="pt-BR" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "1.5rem",
          textAlign: "center",
          background: "#0a0a0b",
          color: "#f2efea",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>Algo deu errado</h1>
        <p style={{ color: "#a8a099", margin: 0, maxWidth: "24rem" }}>
          Não deu pra carregar o site agora. Tenta de novo em instantes.
        </p>
        <button
          onClick={reset}
          style={{
            marginTop: "0.5rem",
            borderRadius: "9999px",
            padding: "0.625rem 1.25rem",
            fontSize: "0.875rem",
            fontWeight: 500,
            color: "#17120a",
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(140deg,#f2b254,#d4832b 55%,#b9671f)",
          }}
        >
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
