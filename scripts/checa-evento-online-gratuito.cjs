/**
 * Confere, com service_role, se a migration 20261204120000 rodou de verdade.
 *
 * Existe por causa da regra do CLAUDE.md: "depois de escrever uma migration
 * nova, nunca assuma que ela já rodou". Código que degrada bem na ausência
 * dela não é desculpa — aqui, por exemplo, a página do evento continuaria
 * abrindo, e o admin só descobriria o problema ao tentar salvar um evento
 * online e receber um erro de constraint sem explicação.
 *
 *   node scripts/checa-evento-online-gratuito.cjs
 */
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(__dirname, "..", ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Faltou o .env.local na raiz do projeto.");
  process.exit(1);
}
for (const linha of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, "");
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error("Faltou NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}

const { createClient } = require("@supabase/supabase-js");
const db = createClient(url, chave, { auth: { persistSession: false } });

async function main() {
  let falhas = 0;
  const ok = (nome, passou, detalhe = "") => {
    console.log(`${passou ? "  ok  " : " FALHA"}  ${nome}${detalhe ? `  — ${detalhe}` : ""}`);
    if (!passou) falhas++;
  };

  // 1. A coluna `modalidade` existe? Pedir a coluna é o teste: se ela não
  //    existir, o PostgREST devolve erro em vez de linhas.
  const { error: erroModalidade } = await db.from("eventos").select("modalidade").limit(1);
  ok("eventos.modalidade existe", !erroModalidade, erroModalidade?.message ?? "");

  // 2. `cidade_uf` aceita nulo? Testa de verdade, inserindo um evento online.
  //    Antes da migration isto falha com not-null violation.
  const slugTeste = `__checagem-online-${Date.now()}`;
  const { data: criado, error: erroInsert } = await db
    .from("eventos")
    .insert({
      slug: slugTeste,
      titulo: "Checagem automática",
      descricao: "Evento temporário criado pela checagem. Pode apagar.",
      modalidade: "online",
      cidade_uf: null,
      data_inicio: "2099-01-01",
      criado_por: (await db.from("profiles").select("id").limit(1).single()).data?.id,
    })
    .select("id")
    .single();
  ok("evento online sem cidade é aceito", !erroInsert, erroInsert?.message ?? "");

  // 3. O check recusa o contrário: online COM cidade.
  if (!erroInsert) {
    const { error: erroContrario } = await db
      .from("eventos")
      .update({ cidade_uf: "Belo Horizonte - MG" })
      .eq("id", criado.id);
    ok("online COM cidade é recusado pelo check", Boolean(erroContrario), erroContrario ? "" : "passou, e não devia");

    // 4. Ingresso gratuito (preco_centavos = 0) é aceito.
    const { error: erroGratuito } = await db
      .from("evento_ingresso_tipos")
      .insert({ evento_id: criado.id, nome: "Checagem grátis", preco_centavos: 0 });
    ok("ingresso com preço zero é aceito", !erroGratuito, erroGratuito?.message ?? "");

    // 5. Preço negativo continua recusado.
    const { error: erroNegativo } = await db
      .from("evento_ingresso_tipos")
      .insert({ evento_id: criado.id, nome: "Checagem negativa", preco_centavos: -1 });
    ok("preço negativo é recusado", Boolean(erroNegativo), erroNegativo ? "" : "passou, e não devia");

    // Limpa o que a checagem criou. Em cascata, leva os tipos junto.
    const { error: erroLimpeza } = await db.from("eventos").delete().eq("id", criado.id);
    ok("limpou o evento de teste", !erroLimpeza, erroLimpeza?.message ?? "");
  }

  console.log(falhas === 0 ? "\nTudo certo: a migration rodou." : `\n${falhas} checagem(ns) falharam.`);
  process.exit(falhas === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
