-- Só o admin pendura mesa num evento.
--
-- Descoberto testando com sessão de mestre de verdade
-- (`scripts/testa-rls-mesa-evento.cjs`): `mesa_cria` e `mesa_mestre_edita`
-- não mencionavam `evento_id`, então um mestre podia pendurar a própria
-- mesa em QUALQUER evento publicado — bastava um insert direto no
-- PostgREST, sem passar pelo formulário, que nem oferece o campo.
--
-- Por que isso importa:
--
-- 1. A página do evento lista as mesas dele. Um mestre qualquer injetava
--    conteúdo numa página curada pelo admin, sem pedir licença.
-- 2. Mesa com `evento_id` exige ingresso APROVADO do mesmo evento pra
--    alguém se candidatar. Pendurar a mesa num evento pago é pôr a própria
--    mesa atrás de um pedágio que o mestre não cobra nem controla.
--
-- É a mesma lição da migration 20261114120000, que fechou essas duas
-- policies: a trava morava no formulário, e formulário não é garantia.
--
-- Quando a decisão for abrir mesa de evento pro mestre, isto vira uma regra
-- com convite (o admin libera o evento, o mestre escolhe entre os
-- liberados) — não um `evento_id` livre.

-- ---------- Criação -------------------------------------------------------

drop policy if exists mesa_cria on public.mesas;

create policy mesa_cria on public.mesas for insert
  with check (
    eh_admin()
    or (
      mestre_id = auth.uid()
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.papel in ('mestre', 'admin')
      )
      -- D12: o valor da mesa de mestre é informativo, combinado fora do site.
      and cobranca_gerenciada_pelo_site = false
      -- D13: a moderação do admin continua; só quem cria mudou.
      and status = 'aguardando_aprovacao'
      -- Novo: evento é curadoria do admin.
      and evento_id is null
    )
  );

-- ---------- Edição --------------------------------------------------------

-- `with check` não alcança o valor antigo, mas aqui não precisa: a regra é
-- absoluta — mesa de não-admin não tem evento, nem na criação nem depois.
-- Sem isto, o mestre criava a mesa limpa e pendurava no evento no update
-- seguinte, que é o mesmo buraco com um passo a mais.
drop policy if exists mesa_mestre_edita on public.mesas;

create policy mesa_mestre_edita on public.mesas for update
  using (mestre_id = auth.uid() or eh_admin())
  with check (
    eh_admin()
    or (mestre_id = auth.uid() and cobranca_gerenciada_pelo_site = false and evento_id is null)
  );

comment on policy mesa_cria on public.mesas is
  'Admin cria qualquer mesa. Mestre cria só a própria, sem cobrança do site, aguardando aprovação e sem evento.';
