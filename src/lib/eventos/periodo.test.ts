import { describe, it, expect } from "vitest";
import {
  temVariosDias,
  periodoPorExtenso,
  periodoCurto,
  pedacosDoAdesivo,
  horarioDoEvento,
  periodoParaJsonLd,
} from "./periodo";

describe("temVariosDias", () => {
  it("sem data final é um dia só", () => {
    expect(temVariosDias("2026-12-12", null)).toBe(false);
  });

  it("data final igual à inicial é um dia só", () => {
    // O formulário permite repetir a data; isso não deve virar "12 a 12".
    expect(temVariosDias("2026-12-12", "2026-12-12")).toBe(false);
  });

  it("data final depois da inicial são vários dias", () => {
    expect(temVariosDias("2026-12-12", "2026-12-14")).toBe(true);
  });
});

describe("periodoPorExtenso", () => {
  it("um dia traz o dia da semana", () => {
    expect(periodoPorExtenso("2026-12-12", null)).toBe("sábado, 12 de dezembro de 2026");
  });

  it("não escorrega de fuso", () => {
    // `new Date("2026-12-12")` é meia-noite UTC, que no Brasil é dia 11.
    // Se este teste quebrar com "11", o `T00:00:00` sumiu de algum lugar.
    expect(periodoPorExtenso("2026-12-12", null)).toContain("12 de dezembro");
  });

  it("vários dias no mesmo mês não repetem o mês", () => {
    expect(periodoPorExtenso("2026-12-12", "2026-12-14")).toBe("12 a 14 de dezembro de 2026");
  });

  it("vários dias NÃO trazem dia da semana", () => {
    // Dizer "sexta-feira" num evento de três dias é falso pros outros dois.
    expect(periodoPorExtenso("2026-12-12", "2026-12-14")).not.toContain("feira");
    expect(periodoPorExtenso("2026-12-12", "2026-12-14")).not.toContain("sábado");
  });

  it("atravessando o mês, escreve os dois meses", () => {
    expect(periodoPorExtenso("2026-11-28", "2026-12-02")).toBe("28 de novembro a 2 de dezembro de 2026");
  });

  it("atravessando o ano, escreve os dois anos", () => {
    expect(periodoPorExtenso("2026-12-30", "2027-01-02")).toBe(
      "30 de dezembro de 2026 a 2 de janeiro de 2027",
    );
  });
});

describe("periodoCurto", () => {
  it("um dia", () => {
    expect(periodoCurto("2026-12-12", null)).toBe("12 dez");
  });

  it("mesmo mês junta os dias", () => {
    expect(periodoCurto("2026-12-12", "2026-12-14")).toBe("12–14 dez");
  });

  it("meses diferentes trazem os dois", () => {
    expect(periodoCurto("2026-11-28", "2026-12-02")).toBe("28 nov – 02 dez");
  });
});

describe("pedacosDoAdesivo", () => {
  it("um dia mostra dia da semana, número e mês", () => {
    expect(pedacosDoAdesivo("2026-12-12", null)).toEqual({ topo: "sáb", destaque: "12", base: "dez" });
  });

  it("vários dias viram intervalo e perdem o dia da semana", () => {
    // O adesivo mostrava só "12", e era o bug que o João viu: evento de
    // três dias anunciado como se fosse um.
    expect(pedacosDoAdesivo("2026-12-12", "2026-12-14")).toEqual({
      topo: null,
      destaque: "12–14",
      base: "dez",
    });
  });

  it("atravessando o mês, o rodapé traz os dois", () => {
    expect(pedacosDoAdesivo("2026-11-28", "2026-12-02")).toEqual({
      topo: null,
      destaque: "28–02",
      base: "nov/dez",
    });
  });
});

describe("horarioDoEvento", () => {
  it("sem horário de início, não há o que mostrar", () => {
    expect(horarioDoEvento(null, "18:00", false)).toBeNull();
  });

  it("corta os segundos que o Postgres devolve em `time`", () => {
    expect(horarioDoEvento("19:00:00", "23:00:00", false)).toEqual({ texto: "19:00–23:00", porDia: false });
  });

  it("só início, sem fim", () => {
    expect(horarioDoEvento("19:00", null, false)).toEqual({ texto: "19:00", porDia: false });
  });

  it("em vários dias marca que o horário é de cada dia", () => {
    // Sem isso, "10:00–18:00" num evento de três dias lê como se ele
    // acontecesse uma vez só.
    expect(horarioDoEvento("10:00", "18:00", true)).toEqual({ texto: "10:00–18:00", porDia: true });
  });
});

describe("periodoParaJsonLd", () => {
  it("um dia com horário", () => {
    expect(periodoParaJsonLd("2026-12-12", null, "19:00", "23:00")).toEqual({
      startDate: "2026-12-12T19:00",
      endDate: "2026-12-12T23:00",
    });
  });

  it("o fim usa o ÚLTIMO dia, com a hora de término", () => {
    // O código antigo mandava `endDate: data_fim` sem hora, que o Google lê
    // como meia-noite — seis horas a mais num evento que acaba às 18h.
    expect(periodoParaJsonLd("2026-12-12", "2026-12-14", "10:00", "18:00")).toEqual({
      startDate: "2026-12-12T10:00",
      endDate: "2026-12-14T18:00",
    });
  });

  it("sem horário nenhum, fica só a data", () => {
    expect(periodoParaJsonLd("2026-12-12", "2026-12-14", null, null)).toEqual({
      startDate: "2026-12-12",
      endDate: "2026-12-14",
    });
  });

  it("data final anterior à inicial é ignorada", () => {
    // Dado inconsistente não deve virar um intervalo invertido no
    // resultado de busca.
    expect(periodoParaJsonLd("2026-12-12", "2026-12-01", null, null).endDate).toBe("2026-12-12");
  });
});
