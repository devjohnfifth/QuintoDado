import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export type ContagemMesas = {
  total: number;
  modalidade: Record<string, number>;
  preco: Record<string, number>;
  sistema: Record<string, number>;
};

type Filtros = { sistema?: string; modalidade?: string; preco?: string };

/**
 * Os filtros de /mesas, como fichas.
 *
 * Antes eram três `<select>` nativos e um botão "Filtrar". Três problemas,
 * e nenhum deles é estético:
 *
 * 1. Exigia DOIS gestos pra ver uma mesa online — abrir o select, escolher,
 *    e ainda achar e apertar "Filtrar". Chip é um toque.
 * 2. Escondia a informação. Select fechado não diz quantas mesas online
 *    existem; às vezes a resposta é zero, e a pessoa filtrava pra chegar
 *    num vazio que dava pra ter previsto.
 * 3. O próprio site já fazia melhor: /presencial filtra por cidade com
 *    chips contados desde sempre. A página mais importante estava pior que
 *    a secundária.
 *
 * São links de verdade, igual aos de /presencial: cada combinação vira um
 * endereço que dá pra compartilhar e que funciona sem JavaScript. Opção com
 * zero mesa fica apagada mas continua clicável — esconder faria parecer que
 * a modalidade não existe, quando o que falta é mesa publicada nela.
 */
export function FiltroMesas({ contagem, filtros }: { contagem: ContagemMesas; filtros: Filtros }) {
  const t = useTranslations("Mesas");

  /** Monta o endereço trocando UMA chave e preservando as outras. */
  const href = (chave: keyof Filtros, valor: string | undefined) => {
    const busca = new URLSearchParams();
    for (const k of ["sistema", "modalidade", "preco"] as const) {
      const v = k === chave ? valor : filtros[k];
      if (v) busca.set(k, v);
    }
    const q = busca.toString();
    return q ? `/mesas?${q}` : "/mesas";
  };

  const temFiltro = Boolean(filtros.sistema || filtros.modalidade || filtros.preco);

  return (
    <nav aria-label={t("filtros.label")} className="grid gap-3">
      <Grupo
        rotulo={t("filtros.porModalidade")}
        opcoes={[
          { valor: undefined, nome: t("filtros.todasModalidades"), n: contagem.total },
          { valor: "online", nome: t("filtros.online"), n: contagem.modalidade.online ?? 0 },
          { valor: "presencial", nome: t("filtros.presencial"), n: contagem.modalidade.presencial ?? 0 },
        ]}
        atual={filtros.modalidade}
        href={(v) => href("modalidade", v)}
      />

      <Grupo
        rotulo={t("filtros.porValor")}
        opcoes={[
          { valor: undefined, nome: t("filtros.qualquerPreco"), n: contagem.total },
          { valor: "gratis", nome: t("filtros.gratuitas"), n: contagem.preco.gratis ?? 0 },
          { valor: "pago", nome: t("filtros.pagas"), n: contagem.preco.pago ?? 0 },
        ]}
        atual={filtros.preco}
        href={(v) => href("preco", v)}
      />

      {/* Sistemas só aparecem quando há mais de um com mesa aberta: uma
          fileira de chips com uma opção só é moldura em volta de nada. */}
      {Object.keys(contagem.sistema).length > 1 ? (
        <Grupo
          rotulo={t("filtros.porSistema")}
          opcoes={[
            { valor: undefined, nome: t("filtros.todosSistemas"), n: contagem.total },
            ...Object.entries(contagem.sistema).map(([slug, dados]) => ({
              valor: slug,
              nome: (dados as unknown as { nome: string; n: number }).nome,
              n: (dados as unknown as { nome: string; n: number }).n,
            })),
          ]}
          atual={filtros.sistema}
          href={(v) => href("sistema", v)}
        />
      ) : null}

      {temFiltro ? (
        <p>
          <Link
            href="/mesas"
            className="text-sm text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
          >
            {t("filtros.limpar")}
          </Link>
        </p>
      ) : null}
    </nav>
  );
}

function Grupo({
  rotulo,
  opcoes,
  atual,
  href,
}: {
  rotulo: string;
  opcoes: { valor: string | undefined; nome: string; n: number }[];
  atual: string | undefined;
  href: (valor: string | undefined) => string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rotulo-caps w-full text-[0.68rem] text-muted-foreground/70 sm:w-20 sm:shrink-0">{rotulo}</span>
      {opcoes.map((opcao) => {
        const ativo = (atual ?? undefined) === opcao.valor;
        return (
          <Link
            key={opcao.nome}
            href={href(opcao.valor)}
            aria-current={ativo ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-[--dur-toque] ease-[--ease-suave] ${
              ativo
                ? "border-primary/60 bg-primary/15 text-primary"
                : `border-border painel hover:border-primary/40 hover:text-foreground ${
                    opcao.n === 0 ? "text-muted-foreground/55" : "text-muted-foreground"
                  }`
            }`}
          >
            {opcao.nome}
            <span
              className={`rounded-full px-1.5 text-xs tabular-nums ${ativo ? "bg-primary/25" : "bg-foreground/10"}`}
            >
              {opcao.n}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
