import { describe, expect, it } from "vitest";
import { temCookieDeSessao } from "./tem-sessao";

describe("temCookieDeSessao", () => {
  it("diz não quando o visitante não tem cookie nenhum", () => {
    expect(temCookieDeSessao([])).toBe(false);
  });

  it("diz não pra quem só tem cookies do site", () => {
    expect(temCookieDeSessao(["NEXT_LOCALE", "_vercel_jwt"])).toBe(false);
  });

  it("reconhece o cookie de sessão do @supabase/ssr", () => {
    expect(temCookieDeSessao(["NEXT_LOCALE", "sb-jqtkjovvrjdpzpbrqyeg-auth-token"])).toBe(true);
  });

  // Token grande vem partido em `.0` e `.1` — se só o pedaço numerado
  // existisse e não fosse reconhecido, o usuário logado apareceria
  // deslogado no cabeçalho.
  it("reconhece o cookie partido em pedaços", () => {
    expect(temCookieDeSessao(["sb-jqtkjovvrjdpzpbrqyeg-auth-token.0"])).toBe(true);
    expect(temCookieDeSessao(["sb-jqtkjovvrjdpzpbrqyeg-auth-token.1"])).toBe(true);
  });

  // Não pode confundir o cookie de verificação de código (PKCE) com sessão,
  // nem um cookie qualquer que por acaso comece com "sb-".
  it("não confunde outros cookies do Supabase com sessão", () => {
    expect(temCookieDeSessao(["sb-jqtkjovvrjdpzpbrqyeg-auth-token-code-verifier"])).toBe(true);
    expect(temCookieDeSessao(["sb-provider-token-outro"])).toBe(false);
  });
});
