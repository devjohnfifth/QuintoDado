# CLAUDE.md — Quinto Dado

> Leia também `docs/Especificacao-Completa_QuintoDado_v1.md` (documento-mãe,
> fonte da verdade — se o código divergir dele, o documento é que está
> certo) e `docs/Modelo-de-Dados_QuintoDado_v1.sql` antes de qualquer tarefa.

## O que é

Site pessoal e plataforma do **Quinto Dado**, criador e mestre de RPG brasileiro.
Três módulos: vitrine/links, biblioteca de suplementos de RPG (freemium) e venda
de mesas comissionadas. Operação solo. Público brasileiro. Tudo em pt-BR.

Objetivo do produto nesta fase: **construir audiência**. Em qualquer dúvida de
escopo, prefira o que aumenta visitas, cadastros e entrada no grupo de WhatsApp.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind · shadcn/ui · Supabase
(Postgres + Auth + RLS) · Cloudflare R2 (arquivos) · Asaas (Pix) · Resend (e-mail).

## Regras invioláveis

1. **Dinheiro em centavos**, `integer`, com coluna de moeda. Nunca `float`.
2. **RLS ligado em toda tabela.** Negar por padrão. `service_role` só no servidor.
3. **Webhook é a fonte da verdade do pagamento.** Nunca confie no redirect de
   sucesso. Valide assinatura e trate reentrega como no-op.
4. **Nunca exponha** `whatsapp_mestre`, `link_grupo_wpp`, `mensagem_boas_vindas`,
   `data_nascimento`, nome civil, telefone ou respostas de linhas e véus em
   endpoint público, payload de RSC, sitemap ou JSON-LD. Só para inscrição com
   status `aprovado`.
   **RLS protege a linha, não a coluna.** Tabela lida publicamente entrega
   todas as colunas dela pra chave anônima — foi assim que nome civil e data de
   nascimento de 55 cadastros ficaram abertos até 15/11/2026. Dado sensível em
   tabela pública mora em **tabela satélite** com RLS própria (`mesa_contato`,
   `evento_pagamento`), não em coluna revogada: grant por coluna quebra as
   *computed columns* (`vagas_preenchidas`, `ingressos_vendidos` recebem a linha
   inteira e exigem SELECT na tabela toda). O que é do próprio usuário sai por
   função `security definer` (`minha_idade`, `meus_dados_pessoais`); o que é de
   terceiros, só por `service_role` com checagem de admin no próprio arquivo.
5. **Gating etário no servidor**, nunca só no front. O gating está em
   **entrar**, não em **ver**: mesa publicada aparece na listagem pra qualquer
   visitante, com o selo de classificação, e a policy `inscricao_cria` é que
   barra a candidatura de quem não tem idade. Esconder a mesa inteira tratava
   todo visitante deslogado como menor e deixava mesa +16 invisível até pro
   Google.
6. **Toda página pública renderiza no servidor** com metadata e Open Graph.
   SEO é prioridade alta neste projeto.
7. **Nenhum texto de interface embutido no JSX.** Tudo em arquivo de mensagem do
   `next-intl` desde o primeiro commit. O site é pt-BR na v1, mas o inglês vem —
   pt-BR fica na raiz sem prefixo, `/en` é reservado. Nunca use `/pt/...`.
   Fora de `/admin`, está migrado (varrido de novo em 24/11/2026 — na
   primeira passada escaparam o menu da conta, o sino de notificações, o
   formulário de perfil e mais quatro telas; não presuma que está limpo,
   confira). Exceção única: `src/app/global-error.tsx`, que substitui o
   layout raiz e não tem `IntlProvider` pra chamar. O painel admin é a dívida
   que sobrou, e tela nova dele nasce com `next-intl` mesmo assim.
8. **Mobile-first.** Tema escuro é o padrão.
9. Regra que mexe em dinheiro ou em reembolso **exige teste automatizado**.

## Identidade visual

**"Luz de mesa"** (desde 29/11/2026). A cena é uma mesa de RPG iluminada por
um abajur: o **âmbar é a LUZ**, o **roxo é a SOMBRA**. Isso não é poesia, é a
regra que decide cada cor:

- Âmbar só onde a luz cai: a ação principal, o número que importa, o item
  ativo, o resultado de um dado. Se tudo é âmbar, nada é.
- Roxo é o objeto que a luz encontra — fundo de card, textura de d20,
  marca d'água. Nunca é co-estrela.
- Superfícies são quentes (madeira na sombra), não plástico azul.

```
--qd-fundo #0a0a0b · --qd-primaria #e9a23b (luz) · --qd-secundaria #6b5bd2 (sombra)
--qd-brasa #c77b2a (âmbar apagado) · --qd-superficie-1 #141312 · --qd-superficie-2 #1c1a17
--qd-texto #f2efea (branco quente) · --qd-texto-suave #a8a099 · --qd-alerta #e0603c
--qd-gradiente       linear-gradient(140deg,#f2b254,#d4832b 55%,#b9671f)  /* superfície */
--qd-gradiente-texto linear-gradient(135deg,#f0ab45,#7a68de)              /* texto recortado */
```

A fonte da verdade é `src/app/globals.css`; esta lista é o resumo. Cor nova
nasce como token lá, nunca como hex solto no JSX.

**O gradiente azul→roxo saiu.** Em superfície grande era a coisa mais datada
do site. Sobraram dois, com papéis separados: `bg-marca` (âmbar com
profundidade) pra superfície preenchida, e `text-marca` (âmbar→roxo) só pra
texto grande recortado. `bg-marca` já define a cor do texto — nunca ponha
`text-white` em cima dele, dá 1,9:1 de contraste.

Dois cuidados que já custaram retrabalho: `--qd-alerta` teve que sair do
amarelo porque `#fbbf24` ficava idêntico à luz da marca, e "atenção" não pode
parecer "destaque"; e trocar a paleta sem varrer o site inteiro deixa as duas
identidades acesas ao mesmo tempo (foram ~30 lugares em 20 arquivos, mais o
`manifest.ts`, o `viewport.themeColor` e o `global-error.tsx`, que repete os
valores na mão porque roda sem o `globals.css`).

Logo: monograma "5D" sobre o roxo da sombra, com padrão de d20. Use o d20
como textura discreta de fundo, nunca competindo com o conteúdo.

**Motion:** as curvas e durações moram em tokens (`--ease-suave`,
`--ease-firme`, `--ease-gaveta`, `--dur-toque`…), vindas do
`emilkowalski/skills`, que é a referência de design engineering do projeto.
Nunca `transition: all`, nunca `ease-in` em UI, nada acima de 300ms fora de
modal e gaveta.

## Convenções

- Nomes de tabela, coluna e rota de domínio em **português** (`mesas`,
  `inscricoes`, `/suplementos`). Código, tipos e utilitários em inglês.
- Server Components por padrão; `"use client"` só quando houver interação.
- Toda mutação passa por Server Action ou Route Handler que revalida a regra
  de negócio no servidor. Nunca confie em validação de formulário.
- Zod para validar toda entrada externa (formulário e webhook).
- Migrações versionadas em `supabase/migrations/`. Nada de alterar schema pela UI.
- `next-intl` com `localePrefix: 'as-needed'` e `defaultLocale: 'pt-BR'`.
- Segredos só em variáveis de ambiente. Nunca commitar `.env`.

## Estado do projeto

Fase atual: **Alfa (semana 1)**. Escopo: home, `/links`, `/sobre`, auth com
papéis e gating etário, catálogo de suplementos gratuitos, uma tabela aleatória
interativa, `/mesas` com candidatura **sem pagamento**, admin mínimo, SEO base
e páginas legais.

**Multi-região:** o site atende uma lista fechada de cidades
(`src/lib/mesas/cidades.ts`), que cresce quando o João decidir. Cada cidade tem
página própria em `/presencial/[cidade]` — é o que responde "RPG presencial em
São Paulo" na busca, e por isso `/presencial/*` **não** pode voltar pro
`disallow` do robots. Quem é de outra região entra pela seção "Sua cidade não
está na lista?", que leva ao moderador regional no WhatsApp.

**Jogos digitais** são um braço futuro da comunidade (jogar junto + conteúdo).
Os textos já comportam a quarta frente; nada anunciado na tela ainda, e o
título da home não muda — é ele que ranqueia hoje.

Fora do escopo agora: pagamento integrado, suplementos pagos, split,
avaliações, blog, lembretes automáticos, cartão e recorrência. Se uma tarefa
pedir algo dessa lista, avise antes de implementar.

**Exceção:** mestre cadastrado (não só admin) *pode* criar mesa, **online ou
presencial**, em `/mesas/nova` (ver `docs/Especificacao-Completa_QuintoDado_v1.md`
§28, D11–D13). Nasce `aguardando_aprovacao` igual a qualquer mesa, valor é só
informativo (`cobranca_gerenciada_pelo_site = false`, nunca entra no fluxo de
Pix).

O mestre gerencia a própria mesa em `/mesas/candidaturas/[id]` (candidaturas),
`/mesas/editar/[id]` e pelo botão de cancelar em `/conta` — vale pras duas
modalidades.

**Mesa comissionada — a que o site cobra e repassa — continua só do admin**, em
qualquer modalidade. O que traz o Conflito A (§5.1) é o site processar o
dinheiro, não a modalidade da mesa: por isso a trava é a cobrança, não o
"presencial". As duas garantias são do banco, não do formulário — policy
`mesa_cria` (não-admin só insere com cobrança desligada e status
`aguardando_aprovacao`) e trigger `mesa_protege_campos` (não-admin não liga a
cobrança depois, não se autopublica, não transfere a mesa).

## Disciplina de qualidade (não repetir)

- **Nunca engula erro de escrita no banco.** Toda Server Action que faz
  insert/update/delete confere o `error` de cada chamada antes de retornar
  sucesso ou redirecionar — inclusive dentro de `Promise.all` com várias
  escritas. Uma escrita que falha e não é checada vira exatamente isto: o
  usuário salva, não vê erro nenhum, e a mudança simplesmente não aparece
  depois. (Aconteceu de verdade com `salvarExtras` em
  `admin/eventos/actions.ts` — a tabela nem existia ainda, por uma migração
  pendente, e a action retornou sucesso mesmo assim.)
- **Depois de escrever uma migration nova, nunca assuma que ela já rodou.**
  Antes de dizer "pronto, testa" pro usuário, confirma com um script
  service_role (`select` na tabela/coluna nova) que ela existe de verdade no
  banco dele. Se não existir, isso é a causa mais provável de qualquer "salvei
  e não aparece" — descarta essa hipótese primeiro, antes de procurar bug em
  outro lugar.
- Código que degrada bem na ausência de uma migração (não derruba a página)
  não é desculpa pra pular a checagem acima — degradar sem quebrar é rede de
  segurança, não substituto de confirmar que a escrita principal funcionou.

## Antes de encerrar uma tarefa

Funciona no mobile · RLS testado com usuário de outro papel · estados de
carregamento, erro e vazio · metadata e OG nas páginas públicas · textos em
pt-BR sem jargão · `pnpm build` e `pnpm test` passando · toda escrita nova
(insert/update/delete) tem o `error` checado, nenhuma ação "engolida" em
`Promise.all` · se a tarefa envolveu migration nova, confirmado via
service_role que ela já rodou antes de pedir pro usuário testar.
