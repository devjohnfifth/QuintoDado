/**
 * Como se escreve o período de um evento.
 *
 * Existe porque três telas mostravam a data do evento e **todas as três
 * mostravam só o dia inicial**: o selo da capa, o adesivo de calendário e a
 * linha de informações. Um evento de 12 a 14 de dezembro aparecia como "12
 * DEZ" em todo lugar, e quem lesse só a página achava que era de um dia.
 * O `data_fim` estava no banco e no JSON-LD, e não chegava aos olhos de
 * ninguém.
 *
 * Tudo aqui é função pura sobre string `YYYY-MM-DD` e `HH:MM[:SS]`, pra dar
 * pra testar sem navegador e sem fuso. As datas do banco são `date` puro —
 * construir `new Date("2026-12-12")` as interpreta como UTC e no Brasil
 * volta um dia; por isso sempre `T00:00:00`, que o JS lê como local.
 */

/** `YYYY-MM-DD` → Date local, sem o tropeço de fuso do construtor ISO. */
function dataLocal(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

function semPonto(txt: string): string {
  return txt.replace(".", "");
}

/**
 * Dia e mês curtos, compostos das partes.
 *
 * Não dá pra pedir `{ day, month: "short" }` de uma vez: em pt-BR o ICU
 * devolve "12 de dez.", com o "de" no meio, e num selo de capa isso come o
 * espaço que não existe. Formatar separado é o único jeito de ter "12 dez"
 * sem sair arrancando pedaço de string formatada.
 */
function diaMesCurto(d: Date): string {
  const dia = d.toLocaleDateString("pt-BR", { day: "2-digit" });
  const mes = semPonto(d.toLocaleDateString("pt-BR", { month: "short" }));
  return `${dia} ${mes}`;
}

/** O evento ocupa mais de um dia? */
export function temVariosDias(inicio: string, fim: string | null | undefined): boolean {
  return Boolean(fim && fim > inicio);
}

/**
 * O período por extenso, pra linha de informações.
 *
 * Um dia:            "sexta-feira, 12 de dezembro de 2026"
 * Mesmo mês:         "12 a 14 de dezembro de 2026"
 * Meses diferentes:  "28 de novembro a 2 de dezembro de 2026"
 * Anos diferentes:   "30 de dezembro de 2026 a 2 de janeiro de 2027"
 *
 * O dia da semana só aparece no evento de um dia: em "12 a 14", dizer
 * "sexta-feira" seria falso pros outros dois dias.
 */
export function periodoPorExtenso(inicio: string, fim: string | null | undefined): string {
  const i = dataLocal(inicio);
  if (!temVariosDias(inicio, fim)) {
    return i.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  const f = dataLocal(fim!);
  const mesmoAno = i.getFullYear() === f.getFullYear();
  const mesmoMes = mesmoAno && i.getMonth() === f.getMonth();

  const dia = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric" });
  const diaMes = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  const completo = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

  if (mesmoMes) return `${dia(i)} a ${completo(f)}`;
  if (mesmoAno) return `${diaMes(i)} a ${completo(f)}`;
  return `${completo(i)} a ${completo(f)}`;
}

/**
 * A versão curta, pro selo sobre a capa onde cabem poucos caracteres.
 *
 * Um dia:      "12 dez"
 * Mesmo mês:   "12–14 dez"
 * Meses dif.:  "28 nov – 2 dez"
 */
export function periodoCurto(inicio: string, fim: string | null | undefined): string {
  const i = dataLocal(inicio);
  if (!temVariosDias(inicio, fim)) return diaMesCurto(i);

  const f = dataLocal(fim!);
  if (i.getFullYear() === f.getFullYear() && i.getMonth() === f.getMonth()) {
    const diaFim = f.toLocaleDateString("pt-BR", { day: "2-digit" });
    const mes = semPonto(i.toLocaleDateString("pt-BR", { month: "short" }));
    return `${i.toLocaleDateString("pt-BR", { day: "2-digit" })}–${diaFim} ${mes}`;
  }
  return `${diaMesCurto(i)} – ${diaMesCurto(f)}`;
}

/**
 * Os pedaços do adesivo de calendário desenhado na capa.
 *
 * Num evento de vários dias ele deixa de mostrar um dia só: a linha de cima
 * vira o intervalo ("12–14") e some o dia da semana, que não se aplica a
 * três dias diferentes.
 */
export function pedacosDoAdesivo(
  inicio: string,
  fim: string | null | undefined,
): { topo: string | null; destaque: string; base: string } {
  const i = dataLocal(inicio);
  const mes = semPonto(i.toLocaleDateString("pt-BR", { month: "short" }));

  if (!temVariosDias(inicio, fim)) {
    return {
      topo: semPonto(i.toLocaleDateString("pt-BR", { weekday: "short" })),
      destaque: i.toLocaleDateString("pt-BR", { day: "2-digit" }),
      base: mes,
    };
  }

  const f = dataLocal(fim!);
  const mesmoMes = i.getFullYear() === f.getFullYear() && i.getMonth() === f.getMonth();
  return {
    topo: null,
    destaque: `${i.toLocaleDateString("pt-BR", { day: "2-digit" })}–${f.toLocaleDateString("pt-BR", { day: "2-digit" })}`,
    // Com meses diferentes, um mês só no rodapé mentiria sobre metade do
    // evento; então mostra os dois.
    base: mesmoMes ? mes : `${mes}/${semPonto(f.toLocaleDateString("pt-BR", { month: "short" }))}`,
  };
}

/**
 * O horário, dito de forma que não minta no evento de vários dias.
 *
 * Num evento de um dia, "19:00–23:00" é o próprio evento. Em três dias, o
 * mesmo texto sugere que ele acontece uma vez só — quando na verdade é a
 * janela de CADA dia. O sufixo resolve sem inventar dado que não existe.
 *
 * Devolve `null` quando não há horário: a tela não deve mostrar um traço
 * solto nem "00:00".
 */
export function horarioDoEvento(
  horaInicio: string | null | undefined,
  horaFim: string | null | undefined,
  variosDias: boolean,
): { texto: string; porDia: boolean } | null {
  if (!horaInicio) return null;
  const hhmm = (h: string) => h.slice(0, 5);
  const texto = horaFim ? `${hhmm(horaInicio)}–${hhmm(horaFim)}` : hhmm(horaInicio);
  return { texto, porDia: variosDias };
}

/**
 * `startDate` e `endDate` do JSON-LD, com hora quando ela existe.
 *
 * O `endDate` antigo era só `data_fim ?? data_inicio`, sem hora nenhuma —
 * o que o Google lê como evento terminando à meia-noite do dia final. Num
 * evento que acaba às 18h do dia 14, isso são seis horas a mais no
 * resultado de busca.
 */
export function periodoParaJsonLd(
  inicio: string,
  fim: string | null | undefined,
  horaInicio: string | null | undefined,
  horaFim: string | null | undefined,
): { startDate: string; endDate: string } {
  const ultimoDia = fim && fim > inicio ? fim : inicio;
  return {
    startDate: horaInicio ? `${inicio}T${horaInicio}` : inicio,
    endDate: horaFim ? `${ultimoDia}T${horaFim}` : ultimoDia,
  };
}
