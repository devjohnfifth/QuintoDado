/**
 * Diz, só olhando os nomes dos cookies, se a requisição *pode* ter sessão.
 *
 * Por que isso existe: `supabase.auth.getUser()` não é uma leitura local —
 * é uma ida à rede até o servidor de auth do Supabase pra validar o JWT, e
 * ela custava 0,6–0,9s medida daqui. O site chamava isso duas vezes em toda
 * requisição (uma no middleware, outra no cabeçalho) **inclusive pra quem
 * nunca logou**, que é a maior parte do público. Eram dois round-trips
 * inteiros gastos pra descobrir, sempre, que não há usuário nenhum.
 *
 * O @supabase/ssr guarda a sessão em cookie `sb-<ref>-auth-token` (e em
 * `...auth-token.0`, `.1` quando o token é grande demais pra um cookie só).
 * Sem nenhum cookie desses não existe sessão possível, e a resposta é não
 * sem sair da máquina.
 *
 * Isto NÃO é autenticação e não substitui `getUser()`: um cookie forjado
 * passa por aqui de boa. O que vem depois é que decide — este atalho só
 * evita perguntar quando a resposta já é conhecida. Nunca use como prova
 * de que alguém está logado.
 */
const PREFIXO = "sb-";
const MARCA = "auth-token";

export function temCookieDeSessao(nomes: readonly string[]): boolean {
  return nomes.some((nome) => nome.startsWith(PREFIXO) && nome.includes(MARCA));
}
