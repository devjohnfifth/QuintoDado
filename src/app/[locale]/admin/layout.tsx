import { redirect } from "@/i18n/navigation";
import { AdminNav } from "./admin-nav";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { LARGURA_SITE } from "@/components/site/container";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          Supabase ainda não está configurado neste ambiente (ver .env.example)
          — o admin não funciona até isso existir.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/entrar", locale });
    return null;
  }

  const { data: perfil } = await supabase
    .from("profiles")
    .select("papel")
    .eq("id", user.id)
    .single();

  if (!perfil || perfil.papel !== "admin") {
    redirect({ href: "/", locale });
    return null;
  }

  return (
    <div className={`${LARGURA_SITE} py-10`}>
      <AdminNav />
      {children}
    </div>
  );
}
