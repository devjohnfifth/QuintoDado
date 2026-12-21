"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

export function DesktopNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  // Suplementos: fora do menu por enquanto (catálogo ainda "em construção"),
  // volta quando o conteúdo estiver pronto pra valer — ver MEMORY.md.
  // Links: fica de fora de propósito — a página só deve ser acessada como
  // link-in-bio externo (Instagram/TikTok), nunca navegada a partir do site.
  const links = [
    { href: "/suplementos", label: t("suplementos") },
    { href: "/mesas", label: t("mesas") },
    { href: "/eventos", label: t("eventos") },
    { href: "/presencial", label: t("presencial") },
    { href: "/sobre", label: t("sobre") },
  ] as const;

  return (
    <nav className="hidden items-center gap-0.5 text-sm lg:flex">
      {links.map((link) => {
        const ativo = pathname === link.href || pathname.startsWith(`${link.href}/`);
        /*
          Dentro da pílula o marcador do item ativo virou uma PASTILHA
          preenchida, no lugar do ponto de luz que havia antes.
          O ponto era um alfinete de 4px pendurado sob o texto: numa
          barra reta ele tinha régua pra se apoiar, mas dentro de uma
          pílula de cantos redondos ele fica solto, sem nada a que se
          alinhar. A pastilha repete a forma da própria pílula, que é o
          que o olho já está lendo ali.
        */
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={ativo ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3 py-2 font-medium transition-colors duration-200 ease-[--ease-suave] ${
              ativo
                ? "bg-foreground/[0.08] text-foreground"
                : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
