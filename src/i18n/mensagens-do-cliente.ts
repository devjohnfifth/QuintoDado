import type { Messages } from "next-intl";

/**
 * Os namespaces que componentes `"use client"` realmente usam.
 *
 * O layout mandava o catálogo inteiro (42 KB de JSON) pro navegador em
 * TODA página, serializado dentro do HTML. A home não precisa dos textos
 * do painel da mesa; a página /sobre não precisa de nenhum deles. Era o
 * maior script embutido do site — 45 KB de um HTML de 150 KB em /sobre.
 *
 * Só entra nesta lista quem é lido por `useTranslations` no cliente.
 * Server Component usa `getTranslations`, que lê no servidor e manda só o
 * texto já pronto — esse não passa por aqui.
 *
 * NÃO edite na mão achando que sabe. `mensagens-do-cliente.test.ts` relê o
 * código-fonte e compara: se alguém escrever `useTranslations("Sobre")`
 * num componente de cliente e não atualizar esta lista, o teste falha.
 * Sem esse teste, a quebra só apareceria em produção, como erro de
 * "namespace not found" na tela de quem abrisse a página.
 */
export const NAMESPACES_DO_CLIENTE = [
  "Candidaturas",
  "CompletarCadastro",
  "Conta",
  "Editor",
  "Entrar",
  "Erro",
  "Eventos",
  "Home",
  "MesaNova",
  "Mesas",
  "Nav",
  "Painel",
  "Suplementos",
] as const;

export function mensagensDoCliente(todas: Messages): Messages {
  const recorte: Record<string, unknown> = {};
  for (const namespace of NAMESPACES_DO_CLIENTE) {
    if (namespace in todas) recorte[namespace] = todas[namespace];
  }
  return recorte as Messages;
}
