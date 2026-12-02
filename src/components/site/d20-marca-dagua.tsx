/**
 * Silhueta de d20 pra usar como marca d'água.
 *
 * O site não tinha nenhum elemento gráfico próprio — era só retângulo e
 * texto. Este d20 entra bem apagado atrás de capas e blocos de destaque: dá
 * assinatura sem competir com o conteúdo. É decorativo, então fica fora da
 * árvore de acessibilidade.
 */
export function D20MarcaDagua({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      className={className}
    >
      {/*
        Só o contorno.

        Tinha também a face central e as três arestas até os vértices. O d20
        do herói (`dado-que-segue.tsx`) perdeu essas linhas quando ganhou o
        monograma no meio — e o site passou a desenhar o MESMO objeto de
        duas formas incompatíveis, a 2.000px de distância uma da outra. A
        marca gráfica do site é uma só; esta é a silhueta dela.
      */}
      <path d="M50 2 L91.6 26 V74 L50 98 L8.4 74 V26 Z" />
    </svg>
  );
}
