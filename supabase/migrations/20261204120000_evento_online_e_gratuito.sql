-- Evento online, e ingresso gratuito.
--
-- Duas limitações que estavam no banco, não na interface:
--
-- 1. `eventos.cidade_uf` era `not null`, então todo evento precisava de uma
--    cidade — não existia evento online.
-- 2. `evento_ingresso_tipos.preco_centavos` tinha `check (preco_centavos > 0)`,
--    então não existia ingresso de graça. O site é freemium e a fase atual é
--    de construir audiência: encontro online gratuito é justamente o formato
--    que traz gente nova, e era o único que o banco recusava.

-- ---------- 1. Modalidade -------------------------------------------------

-- Reusa `modalidade_mesa`, que já existe com ('online','presencial') desde o
-- modelo inicial. Um enum novo e idêntico só daria duas verdades pra mesma
-- coisa, e toda tela que mostra modalidade teria que saber de qual veio.
alter table eventos
  add column if not exists modalidade modalidade_mesa not null default 'presencial';

-- Evento online não tem cidade. O `not null` sai da coluna e a regra vira
-- condicional: presencial exige cidade, online não aceita.
alter table eventos alter column cidade_uf drop not null;

alter table eventos drop constraint if exists evento_cidade_conforme_modalidade;
alter table eventos add constraint evento_cidade_conforme_modalidade check (
  (modalidade = 'presencial' and cidade_uf is not null and length(trim(cidade_uf)) > 0)
  or (modalidade = 'online' and cidade_uf is null)
);

-- `local` é endereço físico: no online ele não significa nada. Quem quiser
-- dizer "no Discord da comunidade" usa a descrição, que é texto livre.
alter table eventos drop constraint if exists evento_local_so_presencial;
alter table eventos add constraint evento_local_so_presencial check (
  modalidade = 'presencial' or local is null
);

-- ---------- 2. Ingresso gratuito ------------------------------------------

-- O check antigo não tem nome previsível (o Postgres gerou um), então
-- descobre e remove pelo que ele verifica, em vez de chutar o nome.
do $$
declare
  nome_constraint text;
begin
  select conname into nome_constraint
  from pg_constraint
  where conrelid = 'evento_ingresso_tipos'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%preco_centavos > 0%';

  if nome_constraint is not null then
    execute format('alter table evento_ingresso_tipos drop constraint %I', nome_constraint);
  end if;
end $$;

alter table evento_ingresso_tipos drop constraint if exists ingresso_preco_nao_negativo;
alter table evento_ingresso_tipos
  add constraint ingresso_preco_nao_negativo check (preco_centavos >= 0);

-- ---------- 3. Chave Pix deixa de ser exigida -----------------------------

-- Evento 100% gratuito não precisa de chave Pix, e pedir uma pra publicar
-- travaria exatamente o caso que esta migração libera. A exigência passa a
-- ser do formulário, e condicional: só quando existe ingresso pago.
-- (A coluna já era nullable; isto fica registrado pra quem ler depois.)

comment on column eventos.modalidade is
  'online | presencial. Online não tem cidade_uf nem local (ver checks).';
comment on constraint ingresso_preco_nao_negativo on evento_ingresso_tipos is
  'Zero é válido: ingresso gratuito. Negativo nunca.';

-- ---------- 4. Ingresso gratuito entra aprovado na hora -------------------

-- A policy antiga fixava `status = 'pendente'` no insert, e isso é
-- proposital: sem ela, qualquer pessoa inseriria 'aprovado' direto pela API
-- e pularia a conferência do Pix. A garantia fica onde estava — no banco —
-- e abre exatamente um caso: ingresso cujo tipo custa zero.
--
-- O `t.evento_id = evento_id` não é redundância: sem ele, alguém pareava um
-- tipo gratuito de OUTRO evento com o evento pago que quisesse, e entrava
-- aprovado sem pagar.
drop policy if exists evento_ingresso_cria on evento_ingressos;
create policy evento_ingresso_cria on evento_ingressos for insert
  with check (
    usuario_id = auth.uid()
    and (
      status = 'pendente'
      or (
        status = 'aprovado'
        and exists (
          select 1 from evento_ingresso_tipos t
          where t.id = tipo_id
            and t.evento_id = evento_ingressos.evento_id
            and t.preco_centavos = 0
        )
      )
    )
  );
