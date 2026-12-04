/**
 * Teste de RLS: mestre criando mesa, e mesa ligada a evento.
 *
 *   node --env-file=.env.local scripts/testa-rls-mesa-evento.cjs
 *
 * A pergunta que motivou isto: "mestre consegue criar mesa pro evento?".
 * O formulário de `/mesas/nova` não oferece o campo — mas formulário não é
 * garantia, e essa lição já custou uma migration inteira neste projeto
 * (ver 20261114120000_mesa_online_do_mestre.sql, que fechou `mesa_cria` e
 * `mesa_mestre_edita` justamente porque a trava morava no form).
 *
 * Então o teste entra no banco com a sessão de um mestre de verdade, via
 * chave anônima — a mesma do navegador — e tenta o que o formulário não
 * deixa. O que ele responde:
 *
 *   1. mestre cria mesa própria, com cobrança desligada e aguardando
 *      aprovação (o caminho legítimo, D12/D13);
 *   2. mestre NÃO se autopublica nem liga a cobrança;
 *   3. mestre consegue, ou não, pendurar a mesa num evento do admin.
 *
 * O item 3 é o que não tem resposta no código: `mesa_cria` não menciona
 * `evento_id`. Este script não assume — ele descobre e imprime.
 *
 * Limpa tudo no fim, inclusive se explodir no meio.
 */

const { createClient } = require("@supabase/supabase-js");

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !ANON || !SERVICE) {
  console.error("Faltou variável. Rode com: node --env-file=.env.local scripts/testa-rls-mesa-evento.cjs");
  process.exit(1);
}

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });

let passou = 0;
let falhou = 0;
const achados = [];

function checa(nome, condicao, detalhe = "") {
  if (condicao) {
    passou++;
    console.log(`  ok     ${nome}`);
  } else {
    falhou++;
    console.log(`  FALHA  ${nome}${detalhe ? ` — ${detalhe}` : ""}`);
  }
}

function anota(texto) {
  achados.push(texto);
  console.log(`  nota   ${texto}`);
}

async function main() {
  const marca = Date.now();
  const email = `mestre-teste-${marca}@exemplo.invalido`;
  const senha = `Teste!${marca}`;
  let userId = null;
  let eventoId = null;
  const mesasCriadas = [];

  try {
    // ---- cenário: um mestre e um evento do admin -------------------------
    const { data: criado, error: erroUser } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
    });
    if (erroUser) throw new Error(`não deu pra criar o usuário: ${erroUser.message}`);
    userId = criado.user.id;

    /*
     * O `profiles` NÃO nasce por trigger: quem cria é a tela de completar
     * cadastro (`completar-cadastro/actions.ts`). Criar o usuário no auth
     * não cria o perfil — a primeira versão deste script assumiu que sim e
     * estourou foreign key.
     *
     * Data de nascimento no passado o bastante pra passar em qualquer gate
     * etário: o teste é sobre quem cria mesa, não sobre idade.
     */
    const { error: erroPerfil } = await admin.from("profiles").insert({
      id: userId,
      username: `mestre_teste_${marca}`,
      nome_exibicao: "Mestre de Teste",
      data_nascimento: "1990-01-01",
      papel: "mestre",
    });
    if (erroPerfil) throw new Error(`não deu pra criar o perfil: ${erroPerfil.message}`);

    const { data: evento, error: erroEvento } = await admin
      .from("eventos")
      .insert({
        slug: `__rls-evento-${marca}`,
        titulo: "Evento do teste de RLS",
        descricao: "Temporário.",
        modalidade: "online",
        cidade_uf: null,
        data_inicio: "2099-01-01",
        status: "publicado",
        criado_por: userId,
      })
      .select("id")
      .single();
    if (erroEvento) throw new Error(`não deu pra criar o evento: ${erroEvento.message}`);
    eventoId = evento.id;

    // ---- entra como o mestre, pela chave anônima -------------------------
    const comoMestre = createClient(URL, ANON, { auth: { persistSession: false } });
    const { error: erroLogin } = await comoMestre.auth.signInWithPassword({ email, password: senha });
    if (erroLogin) throw new Error(`não deu pra entrar como mestre: ${erroLogin.message}`);

    /*
     * `sistema_id` é not-null. Sem ele, TODO insert falha por motivo que
     * não tem nada a ver com RLS — e a primeira versão deste script
     * concluiu "o banco recusa mesa em evento" quando na verdade recusava
     * mesa sem sistema. Erro de leitura que daria resposta errada.
     */
    const { data: sistema } = await admin.from("sistemas").select("id").limit(1).single();
    if (!sistema) throw new Error("não há sistema cadastrado pra usar no teste");

    const baseMesa = {
      mestre_id: userId,
      sistema_id: sistema.id,
      tipo: "one_shot",
      titulo: "Mesa do teste",
      sinopse: "Temporária.",
      modalidade: "online",
      classificacao: "livre",
      nivel_experiencia: "iniciante",
      frequencia: "unica",
      data_inicio: "2099-01-01",
      horario_inicio: "19:00",
      horario_fim: "22:00",
      vagas_total: 4,
      min_jogadores: 2,
    };

    // 1. o caminho legítimo
    const { data: mesaOk, error: erroOk } = await comoMestre
      .from("mesas")
      .insert({
        ...baseMesa,
        slug: `__rls-mesa-ok-${marca}`,
        cobranca_gerenciada_pelo_site: false,
        status: "aguardando_aprovacao",
      })
      .select("id")
      .single();
    checa("mestre cria a própria mesa (cobrança off, aguardando aprovação)", !erroOk, erroOk?.message ?? "");
    if (mesaOk) mesasCriadas.push(mesaOk.id);

    // 2. as duas travas que já são do banco
    const { error: erroPublica } = await comoMestre.from("mesas").insert({
      ...baseMesa,
      slug: `__rls-mesa-pub-${marca}`,
      cobranca_gerenciada_pelo_site: false,
      status: "publicada",
    });
    checa("mestre NÃO se autopublica", Boolean(erroPublica), erroPublica ? "" : "passou, e não devia");

    const { error: erroCobranca } = await comoMestre.from("mesas").insert({
      ...baseMesa,
      slug: `__rls-mesa-cob-${marca}`,
      cobranca_gerenciada_pelo_site: true,
      status: "aguardando_aprovacao",
    });
    checa("mestre NÃO liga a cobrança do site", Boolean(erroCobranca), erroCobranca ? "" : "passou, e não devia");

    // 3. a pergunta em aberto: mesa pendurada num evento
    const { data: mesaEvento, error: erroEventoMesa } = await comoMestre
      .from("mesas")
      .insert({
        ...baseMesa,
        slug: `__rls-mesa-evt-${marca}`,
        cobranca_gerenciada_pelo_site: false,
        status: "aguardando_aprovacao",
        evento_id: eventoId,
      })
      .select("id")
      .single();
    if (mesaEvento) mesasCriadas.push(mesaEvento.id);

    if (!mesaOk) {
      anota("inconclusivo: o insert legítimo já falhou, então o teste do evento não diz nada");
    } else {
      checa(
        "mestre NÃO pendura a mesa num evento",
        Boolean(erroEventoMesa),
        erroEventoMesa ? "" : "passou, e não devia — ver 20261204160000",
      );
    }

    // E não dá pra contornar criando limpa e editando depois.
    if (mesaOk) {
      const { error: erroUpdate } = await comoMestre
        .from("mesas")
        .update({ evento_id: eventoId })
        .eq("id", mesaOk.id);
      checa(
        "mestre NÃO pendura a mesa num evento DEPOIS, pela edição",
        Boolean(erroUpdate),
        erroUpdate ? "" : "passou, e não devia — o buraco com um passo a mais",
      );
    }
  } finally {
    for (const id of mesasCriadas) await admin.from("mesas").delete().eq("id", id);
    if (eventoId) await admin.from("eventos").delete().eq("id", eventoId);
    if (userId) await admin.auth.admin.deleteUser(userId);
    console.log("\n  (limpeza feita)");
  }

  console.log(`\n${passou} ok, ${falhou} falha(s).`);
  if (achados.length > 0) console.log("Achados:\n - " + achados.join("\n - "));
  process.exit(falhou === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
