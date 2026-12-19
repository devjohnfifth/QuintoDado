import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import mensagens from "../../messages/pt-BR.json";
import { NAMESPACES_DO_CLIENTE, mensagensDoCliente } from "./mensagens-do-cliente";

/** Varre src/ atrás de todo arquivo marcado "use client". */
function arquivosDeCliente(dir = join(process.cwd(), "src")): string[] {
  const achados: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      achados.push(...arquivosDeCliente(caminho));
      continue;
    }
    if (!/\.tsx?$/.test(nome)) continue;
    const fonte = readFileSync(caminho, "utf8");
    if (/^\s*["']use client["']/m.test(fonte)) achados.push(caminho);
  }
  return achados;
}

describe("mensagens enviadas pro cliente", () => {
  const usados = new Set<string>();
  for (const arquivo of arquivosDeCliente()) {
    const fonte = readFileSync(arquivo, "utf8");
    for (const achado of fonte.matchAll(/useTranslations\(\s*["']([^"']+)["']\s*\)/g)) {
      // "Home.eventos" é lido a partir do namespace de topo "Home".
      usados.add(achado[1].split(".")[0]);
    }
  }

  // Este é o teste que importa: se um componente de cliente passar a usar
  // um namespace que o layout não manda, next-intl estoura na tela do
  // visitante. Aqui estoura no `pnpm test`, antes de subir.
  it("cobre todo namespace que algum componente de cliente lê", () => {
    const faltando = [...usados].filter(
      (ns) => !(NAMESPACES_DO_CLIENTE as readonly string[]).includes(ns),
    );
    expect(faltando, `adicione em NAMESPACES_DO_CLIENTE: ${faltando.join(", ")}`).toEqual([]);
  });

  // O outro lado: namespace que ninguém mais lê no cliente é peso morto
  // viajando em toda página. Falhar aqui não é bug, é faxina pendente.
  it("não carrega namespace que nenhum cliente lê", () => {
    const sobrando = NAMESPACES_DO_CLIENTE.filter((ns) => !usados.has(ns));
    expect(sobrando, `remova de NAMESPACES_DO_CLIENTE: ${sobrando.join(", ")}`).toEqual([]);
  });

  it("todo namespace da lista existe no catálogo", () => {
    const inexistentes = NAMESPACES_DO_CLIENTE.filter((ns) => !(ns in mensagens));
    expect(inexistentes).toEqual([]);
  });

  it("o recorte é menor que o catálogo inteiro", () => {
    const recorte = JSON.stringify(mensagensDoCliente(mensagens as never)).length;
    const total = JSON.stringify(mensagens).length;
    expect(recorte).toBeLessThan(total);
  });
});
