/** O mínimo que uma lista precisa saber pra decidir se a mesa ainda tem lugar. */
type MesaComVagas = { vagas_total: number; vagas_preenchidas: number };

/**
 * Quantas cadeiras ainda sobram.
 *
 * Nunca negativo: `vagas_preenchidas` é uma função do banco que conta
 * inscrições aprovadas, e nada impede o mestre de aprovar mais gente do que
 * o total de vagas. Quando isso acontece a mesa está lotada, não "com -1
 * vagas".
 */
export function vagasLivres(mesa: MesaComVagas): number {
  return Math.max(0, mesa.vagas_total - mesa.vagas_preenchidas);
}

export function mesaLotada(mesa: MesaComVagas): boolean {
  return vagasLivres(mesa) === 0;
}

/**
 * Joga as mesas lotadas pro fim da lista, sem bagunçar o resto.
 *
 * Ordena no lugar e devolve o mesmo array. Como o `sort` do JS é estável,
 * qualquer ordem que a lista já tivesse (data, sistema favorito) continua
 * valendo dentro de cada grupo — e aplicar este por último faz dele o
 * critério mais forte.
 *
 * Por que lotada vai pro fim: quem abre a lista está procurando mesa pra
 * jogar. Mesa cheia não some (ver uma mesa boa lotada é o que faz a pessoa
 * voltar), mas não ocupa o lugar de uma em que dá pra entrar hoje.
 */
export function lotadasPorUltimo<T extends MesaComVagas>(mesas: T[]): T[] {
  return mesas.sort((a, b) => Number(mesaLotada(a)) - Number(mesaLotada(b)));
}

/**
 * Filtro PostgREST de "mesa que ainda dá pra entrar hoje".
 *
 * A home mostrava, em 01/12/2026, uma mesa datada de 22/NOV com o selo
 * COMEÇA e o texto "Faltam 2 pra confirmar a mesa" — nove dias no passado.
 * A de baixo tinha começado em 13/SET. A query ordenava por `data_inicio`
 * ascendente sem piso nenhum, então a mesa MAIS VELHA era a primeira coisa
 * que o visitante via na seção mais importante do site. A promessa central
 * ("tem lugar pra você, e está quase enchendo") era desmentida pelo próprio
 * card.
 *
 * A regra tem duas metades, e a segunda é a que não é óbvia:
 *
 * - Mesa `publicada` ou `confirmada` com data no passado é dado velho. Ela
 *   nunca começou, ou começou e ninguém atualizou o status. Sai.
 * - Mesa `em_andamento` com data no passado é o caso NORMAL: campanha que
 *   começou e continua, e em que ainda dá pra entrar se sobrar cadeira.
 *   Fica — o que muda é o verbo do adesivo, que vira "desde" em vez de
 *   "começa" (ver `mesa-card.tsx`).
 *
 * Em PostgREST, filtros de primeiro nível são AND entre si, então isto
 * compõe com o `.in("status", …)` como:
 *   status IN (…) AND (status = 'em_andamento' OR data_inicio >= hoje)
 */
export function filtroAindaAcontece(hoje: string): string {
  return `status.eq.em_andamento,data_inicio.gte.${hoje}`;
}

/**
 * Status de inscrição que ainda esperam uma decisão do mestre.
 *
 * Mora aqui, e não numa constante solta em cada tela, porque três lugares
 * precisam concordar sobre o que é "pendente": a lista de candidaturas, o
 * contador na página da mesa e o contador em `/conta`. Se divergirem, o
 * mestre vê "2 esperando" num lugar e três linhas no outro — e para de
 * confiar no número.
 */
export const INSCRICAO_PENDENTE = ["candidatura_enviada", "aguardando_pagamento", "pago_em_analise"] as const;

/** Quantas candidaturas desta lista ainda esperam decisão. */
export function contarPendentes(inscricoes: { status: string }[] | null | undefined): number {
  return (inscricoes ?? []).filter((i) => (INSCRICAO_PENDENTE as readonly string[]).includes(i.status)).length;
}
