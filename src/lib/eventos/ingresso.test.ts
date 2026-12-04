import { describe, it, expect } from "vitest";
import { ingressoGratuito, statusInicialDoIngresso, exigeChavePix } from "./ingresso";

describe("ingressoGratuito", () => {
  it("zero é de graça", () => {
    expect(ingressoGratuito(0)).toBe(true);
  });

  it("um centavo NÃO é de graça", () => {
    // O caso que importa: se 1 contasse como gratuito, o ingresso entraria
    // aprovado sem ninguém conferir o Pix de R$ 0,01 — e a mesma frouxidão
    // aplicada a arredondamento abriria o buraco pra valores maiores.
    expect(ingressoGratuito(1)).toBe(false);
  });

  it("preço cheio não é de graça", () => {
    expect(ingressoGratuito(4500)).toBe(false);
  });
});

describe("statusInicialDoIngresso", () => {
  it("pago nasce pendente, esperando conferência do Pix", () => {
    expect(statusInicialDoIngresso(4500)).toBe("pendente");
  });

  it("gratuito nasce aprovado", () => {
    expect(statusInicialDoIngresso(0)).toBe("aprovado");
  });

  it("um centavo continua pendente", () => {
    // Trava a fronteira: é aqui que um "arredonda pra baixo" viraria
    // ingresso aprovado sem pagamento.
    expect(statusInicialDoIngresso(1)).toBe("pendente");
  });
});

describe("exigeChavePix", () => {
  it("evento só com ingresso gratuito não precisa de chave", () => {
    expect(exigeChavePix([0, 0])).toBe(false);
  });

  it("um pago no meio de gratuitos já exige a chave", () => {
    // O caso que o formulário erraria sozinho: o admin põe três ingressos
    // de cortesia e um pago, e sem a chave ninguém consegue pagar o pago.
    expect(exigeChavePix([0, 0, 2500])).toBe(true);
  });

  it("evento todo pago exige a chave", () => {
    expect(exigeChavePix([4500])).toBe(true);
  });

  it("sem nenhum tipo de ingresso, falha fechado", () => {
    // Estado inválido: o formulário exige ao menos um tipo. Se chegar aqui
    // vazio, exigir a chave é o lado seguro do erro.
    expect(exigeChavePix([])).toBe(true);
  });
});
