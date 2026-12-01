import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quinto Dado — RPG de mesa",
    short_name: "Quinto Dado",
    description: "Mesas de RPG online e presenciais, e material autoral gratuito com o Mestre Quintão.",
    start_url: "/",
    display: "standalone",
    // Mesmos valores do `--qd-fundo` e do `viewport.themeColor`. Ficaram
    // na paleta antiga depois da troca pra "luz de mesa": no celular isso
    // aparece na tela de abertura do app instalado e na barra do sistema.
    background_color: "#0a0a0b",
    theme_color: "#0a0a0b",
    // Os ícones têm margem de sobra em volta da arte de propósito: o Google
    // recorta o favicon num círculo e o Android numa máscara, e sem essa
    // folga a moldura do d20 era cortada. Por isso também servem como
    // `maskable`, que exige a arte dentro de 80% do diâmetro.
    icons: [
      {
        src: "/icon.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
