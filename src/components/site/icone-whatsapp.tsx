/**
 * O símbolo do WhatsApp.
 *
 * A lucide não traz ícones de marca, e o `MessageCircle` genérico que estava
 * no lugar jogava fora a pista mais forte que este site tem: o público é
 * brasileiro e a conversão principal é um grupo de WhatsApp. "Entrar na
 * comunidade" com um balão qualquer não diz pra onde o toque leva — e leva
 * pra fora do navegador, abrindo outro aplicativo.
 *
 * Desenhado como glifo de uma cor só (`currentColor`), não na marca verde:
 * ele vive dentro do botão âmbar, e na paleta "luz de mesa" o verde do
 * WhatsApp seria uma terceira cor disputando a luz. O formato já identifica.
 */
export function IconeWhatsApp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.2 0 4.27.86 5.83 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24Z" />
      <path d="M9.32 7.09c-.19-.42-.38-.43-.56-.44l-.48-.01c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.44 1.03 2.6c.12.17 1.74 2.79 4.3 3.8 2.12.84 2.55.67 3.01.63.46-.04 1.49-.61 1.7-1.19.21-.59.21-1.09.15-1.2-.06-.1-.23-.16-.48-.29-.25-.12-1.49-.73-1.72-.82-.23-.08-.4-.12-.56.13-.17.25-.65.81-.79.98-.15.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.24-.75-.67-1.25-1.49-1.4-1.74-.14-.25-.01-.39.11-.51.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.55-1.37-.77-1.88Z" />
    </svg>
  );
}
