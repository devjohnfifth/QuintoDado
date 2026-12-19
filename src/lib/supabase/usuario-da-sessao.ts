import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "./server";
import { isSupabaseConfigured } from "./is-configured";
import { temCookieDeSessao } from "./tem-sessao";

/**
 * Quem está logado nesta requisição — ou `null`.
 *
 * Existe por dois motivos, os dois de velocidade:
 *
 * 1. `supabase.auth.getUser()` é ida à rede até o servidor de auth (0,6–0,9s
 *    medido daqui), e as páginas públicas chamavam isso mesmo pra visitante
 *    deslogado — gastando o round-trip inteiro pra ouvir "não tem ninguém".
 *    Sem cookie de sessão, aqui a resposta sai sem sair da máquina.
 *
 * 2. `cache()` do React memoiza por requisição. A listagem de mesas pedia o
 *    usuário duas vezes na mesma renderização (sistemas favoritos e checagem
 *    de admin) e pagava dois round-trips. Agora é um, no máximo.
 *
 * Continua sendo `getUser()` por baixo — o JWT é validado no servidor do
 * Supabase, não aqui. O atalho do cookie só evita a pergunta quando não há
 * nem candidato a sessão; ele nunca afirma que alguém está logado.
 *
 * Para leitura em página. Mutação (Server Action, Route Handler) chama
 * `getUser()` direto: ali o custo não importa e o caminho curto não vale o
 * risco de alguém ler este atalho como autorização.
 */
export const usuarioDaSessao = cache(async () => {
  if (!isSupabaseConfigured()) return null;

  const cookieStore = await cookies();
  if (!temCookieDeSessao(cookieStore.getAll().map((cookie) => cookie.name))) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ?? null;
});
