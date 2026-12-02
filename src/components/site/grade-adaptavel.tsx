import type { ReactNode } from "react";

/**
 * Grade que se ajusta à quantidade de itens.
 *
 * Duas variantes, porque o site tem dois formatos de card:
 *
 * - `cards` (padrão): cards verticais, como suplemento e evento. O site tem
 *   poucos itens por lista, e três cards estreitos numa tela larga deixavam
 *   metade da página vazia — então um item ocupa a largura toda em destaque,
 *   dois dividem ao meio, e três viram duas colunas com o último
 *   atravessando, pra não sobrar card órfão.
 *
 * - `lista`: cards horizontais, como a mesa. Eles não cabem em três colunas.
 *   Até quatro, uma coluna só, pra cada mesa ter presença; de cinco em
 *   diante, duas colunas, senão a página fica comprida demais.
 *
 * `cascata` (globals.css) faz os filhos entrarem conforme alcançam a tela.
 */
export function GradeAdaptavel<T>({
  itens,
  chave,
  render,
  colunas = "sm:grid-cols-2 lg:grid-cols-3",
  variante = "cards",
  temImagem,
  className,
}: {
  itens: T[];
  chave: (item: T) => string;
  /** `destaque` só é usado na variante `cards`; em `lista` vem sempre false. */
  render: (item: T, destaque: boolean) => ReactNode;
  colunas?: string;
  variante?: "cards" | "lista";
  /** Diz se o item tem capa de verdade. Sem isso, ele não vira `destaque`. */
  temImagem?: (item: T) => boolean;
  /** Extras na grade — ex.: `grade-deslocada`, que desce a coluna do meio. */
  className?: string;
}) {
  if (variante === "lista") {
    /*
     * `minmax(0, 1fr)` e `min-w-0`, não `1fr` e nada: item de grid nasce com
     * `min-width: auto`, então a coluna estica até caber o conteúdo mínimo do
     * filho. O card de mesa tem a sinopse com `truncate` (= `nowrap`), cujo
     * mínimo é a frase inteira numa linha — e a lista crescia pra milhares de
     * pixels pra fora da tela. Travar o mínimo em 0 é o que deixa o `truncate`
     * fazer o trabalho dele.
     */
    return (
      <ul
        className={`cascata grid grid-cols-[minmax(0,1fr)] gap-4 ${
          itens.length > 4 ? "xl:grid-cols-[repeat(2,minmax(0,1fr))]" : ""
        }`}
      >
        {itens.map((item) => (
          <li key={chave(item)} className="min-w-0">
            {render(item, false)}
          </li>
        ))}
      </ul>
    );
  }

  if (itens.length === 1) return <div className="cascata">{render(itens[0], true)}</div>;

  const tres = itens.length === 3;
  const poucos = itens.length === 2 || tres;

  return (
    <ul className={`cascata grid gap-4 ${poucos ? "sm:grid-cols-2" : colunas} ${className ?? ""}`}>
      {itens.map((item, i) => {
        // No trio, o terceiro atravessa as duas colunas e entra em modo
        // destaque (capa à esquerda, texto à direita).
        //
        // Só que destaque reserva 42% da largura pra ARTE, e com capa
        // gerada essa metade era gradiente liso num card de ponta a ponta.
        // Promover ao formato largo um item que não tem imagem é dar o
        // maior palco do bloco pro único que não tem o que mostrar.
        const atravessa = tres && i === 2 && (temImagem?.(item) ?? true);
        return (
          <li key={chave(item)} className={atravessa ? "sm:col-span-2" : undefined}>
            {render(item, atravessa)}
          </li>
        );
      })}
    </ul>
  );
}
