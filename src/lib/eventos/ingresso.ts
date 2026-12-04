/**
 * Regras de ingresso de evento que mexem em dinheiro.
 *
 * Separadas em função pura porque a regra 9 do CLAUDE.md exige teste
 * automatizado em qualquer regra que mexa em dinheiro — e porque a mesma
 * decisão precisa valer em três lugares que não podem divergir: a Server
 * Action que cria o ingresso, a tela que decide se mostra a chave Pix, e a
 * policy do banco que autoriza o insert já aprovado.
 *
 * A fonte da verdade continua sendo o banco (ver
 * `20261204120000_evento_online_e_gratuito.sql`): aqui é a mesma regra
 * escrita pra virar interface em vez de erro de constraint.
 */

/** Centavos, `integer`. Nunca float — regra 1 do CLAUDE.md. */
export type PrecoCentavos = number;

/**
 * Ingresso de graça?
 *
 * Só zero exato. Não existe "quase de graça": um centavo já é cobrança, e
 * tratar 1 como gratuito pularia a conferência do Pix por arredondamento.
 */
export function ingressoGratuito(precoCentavos: PrecoCentavos): boolean {
  return precoCentavos === 0;
}

/**
 * Com que status o ingresso nasce.
 *
 * Pago nasce `pendente`: alguém precisa conferir o Pix antes de valer.
 * Gratuito nasce `aprovado`: não há o que conferir, e deixar pendente
 * obrigaria o admin a aprovar na mão uma fila de gente que não deve nada —
 * o que, num evento online e gratuito, é justamente o volume que se espera.
 */
export function statusInicialDoIngresso(precoCentavos: PrecoCentavos): "pendente" | "aprovado" {
  return ingressoGratuito(precoCentavos) ? "aprovado" : "pendente";
}

/**
 * O evento precisa de chave Pix pra ser publicado?
 *
 * Só se existir ao menos um ingresso pago. Exigir a chave de um evento
 * 100% gratuito travaria exatamente o formato que a migração liberou.
 *
 * Lista vazia conta como "precisa": evento sem nenhum tipo de ingresso é
 * estado inválido, e falhar fechado aqui é mais seguro que liberar uma
 * publicação que o formulário deveria ter barrado antes.
 */
export function exigeChavePix(precos: PrecoCentavos[]): boolean {
  if (precos.length === 0) return true;
  return precos.some((p) => !ingressoGratuito(p));
}
