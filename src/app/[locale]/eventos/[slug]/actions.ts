"use server";

import { revalidatePath } from "next/cache";
import { statusInicialDoIngresso } from "@/lib/eventos/ingresso";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { meusDadosPessoais } from "@/lib/auth/dados-pessoais";
import { notificarAdminsSobreIngressoPendente } from "@/lib/notificacoes/ingresso";

const schema = z.object({
  eventoId: z.string().uuid(),
  tipoId: z.string().uuid(),
  slug: z.string().min(1),
  nomeCompleto: z.string().trim().min(3, "Digite seu nome completo.").max(160).optional(),
  telefone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Digite um número de telefone válido, com DDD.")
    .optional(),
});

/** `gratuito` muda o que a tela diz depois: "já está confirmado" em vez de
 *  "agora paga o Pix e espera a conferência". */
export type ComprarIngressoResult = { ok: true; gratuito: boolean } | { ok: false; error: string };

export async function comprarIngressoAction(input: unknown): Promise<ComprarIngressoResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { eventoId, tipoId, slug, nomeCompleto, telefone } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Você precisa estar logado." };
  }

  const [perfil, { data: evento }, { data: tipo }] = await Promise.all([
    // Dados pessoais vêm pela função, não pela coluna (migration 20261115210000).
    meusDadosPessoais(supabase),
    supabase
      .from("eventos")
      .select("titulo, status, capacidade_maxima, ingressos_vendidos, vendas_abertas")
      .eq("id", eventoId)
      .single(),
    supabase
      .from("evento_ingresso_tipos")
      .select("nome, ativo, quantidade_maxima, ingressos_vendidos_tipo, preco_centavos")
      .eq("id", tipoId)
      .eq("evento_id", eventoId)
      .single(),
  ]);

  if (!evento || evento.status !== "publicado") {
    return { ok: false, error: "Esse evento não está mais disponível." };
  }
  if (!evento.vendas_abertas) {
    return { ok: false, error: "Vendas indisponíveis no momento." };
  }
  if (!tipo || !tipo.ativo) {
    return { ok: false, error: "Esse tipo de ingresso não está mais disponível." };
  }
  if (evento.capacidade_maxima && evento.ingressos_vendidos >= evento.capacidade_maxima) {
    return { ok: false, error: "As vagas desse evento esgotaram." };
  }
  if (tipo.quantidade_maxima && tipo.ingressos_vendidos_tipo >= tipo.quantidade_maxima) {
    return { ok: false, error: "Esse tipo de ingresso esgotou." };
  }

  const nomeFinal = perfil?.nome_completo || nomeCompleto;
  if (!nomeFinal) {
    return { ok: false, error: "Informe seu nome completo pra continuar." };
  }
  const telefoneFinal = perfil?.telefone || telefone;
  if (!telefoneFinal) {
    return { ok: false, error: "Informe seu telefone pra continuar." };
  }

  const dadosPerfilNovos: Record<string, string> = {};
  if (!perfil?.nome_completo && nomeCompleto) dadosPerfilNovos.nome_completo = nomeCompleto;
  if (!perfil?.telefone && telefone) dadosPerfilNovos.telefone = telefone;
  if (Object.keys(dadosPerfilNovos).length > 0) {
    const { error: perfilError } = await supabase
      .from("profiles")
      .update(dadosPerfilNovos)
      .eq("id", user.id);
    if (perfilError) {
      console.error("[comprarIngressoAction] erro ao salvar nome/telefone no perfil:", perfilError.message);
    }
  }

  /*
   * Gratuito entra aprovado; pago entra pendente, esperando o Pix.
   *
   * O preço vem do BANCO (`tipo.preco_centavos`), nunca do formulário — e a
   * policy `evento_ingresso_cria` confere a mesma coisa de novo no insert,
   * então mesmo que esta linha errasse, ninguém entra aprovado sem o tipo
   * custar zero. Ver `20261204120000_evento_online_e_gratuito.sql`.
   */
  const status = statusInicialDoIngresso(tipo.preco_centavos);
  const gratuito = status === "aprovado";

  const { error: ingressoError } = await supabase
    .from("evento_ingressos")
    .insert({
      evento_id: eventoId,
      tipo_id: tipoId,
      usuario_id: user.id,
      status,
      aprovado_em: gratuito ? new Date().toISOString() : null,
    });

  if (ingressoError) {
    if (ingressoError.code === "23505") {
      return { ok: false, error: "Você já tem uma solicitação de ingresso pra esse evento." };
    }
    console.error("[comprarIngressoAction] erro:", ingressoError.message);
    return { ok: false, error: "Não deu pra enviar sua solicitação. Tente de novo em instantes." };
  }

  // Só avisa o admin do que ele precisa fazer. Ingresso gratuito já está
  // aprovado: notificar aqui encheria a caixa de pendência que não existe.
  if (!gratuito) {
    await notificarAdminsSobreIngressoPendente(eventoId, evento.titulo, tipo.nome, nomeFinal);
  }

  revalidatePath(`/eventos/${slug}`);
  revalidatePath("/conta");
  return { ok: true, gratuito };
}

/**
 * Dados de pagamento do evento (chave Pix e WhatsApp de confirmação).
 *
 * Eles NÃO podem sair junto com a página: o botão de comprar é componente de
 * cliente, então qualquer prop que ele receba viaja no payload de RSC e fica
 * visível pra quem só abriu o endereço — inclusive quem nem tem conta. É o
 * que a regra 4 do CLAUDE.md proíbe.
 *
 * Aqui eles só saem depois de confirmar que há sessão, e só quando a pessoa
 * abre o diálogo de compra.
 */
export type DadosPagamento =
  | { ok: true; chavePix: string | null; whatsapp: string | null }
  | { ok: false; error: string };

export async function dadosPagamentoAction(slug: string): Promise<DadosPagamento> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Você precisa estar logado." };

  // Os dados moram em `evento_pagamento` desde a migration 20261115220000, e
  // a policy de lá repete o que esta action já checava: precisa de sessão e o
  // evento precisa estar publicado. O embed parte do evento pelo slug.
  const { data: encontrado, error } = await supabase
    .from("eventos")
    .select("evento_pagamento(chave_pix, whatsapp_confirmacao)")
    .eq("slug", slug)
    .eq("status", "publicado")
    .maybeSingle();

  const data = (encontrado?.evento_pagamento ?? null) as {
    chave_pix: string | null;
    whatsapp_confirmacao: string | null;
  } | null;

  if (error) {
    console.error("[eventos/pagamento] erro ao buscar dados:", error.message);
    return { ok: false, error: "Não deu pra carregar os dados de pagamento agora." };
  }
  // Dois "vazios" diferentes: evento que não existe (ou saiu do ar) e evento
  // publicado sem dado de pagamento cadastrado. A mensagem antiga servia só
  // pro primeiro, e o segundo mandaria a pessoa embora sem motivo.
  if (!encontrado) return { ok: false, error: "Esse evento não está mais disponível." };
  if (!data || (!data.chave_pix && !data.whatsapp_confirmacao)) {
    return { ok: false, error: "Os dados de pagamento desse evento ainda não foram cadastrados." };
  }

  return { ok: true, chavePix: data.chave_pix, whatsapp: data.whatsapp_confirmacao };
}
