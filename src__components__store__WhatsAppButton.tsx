import { WhatsAppIcon } from "./brand-icons";

export function whatsappLink(number: string, text?: string) {
  const digits = number.replace(/[^0-9]/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function WhatsAppButton({ number, storeName }: { number: string; storeName: string }) {
  if (!number) return null;
  return (
    <a
      href={whatsappLink(number, `Hello ${storeName}, I have a question.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="no-print fixed bottom-5 right-4 z-[60] grid size-13 place-items-center rounded-full bg-[#1f7a4d] text-white shadow-lg transition-transform hover:scale-105 sm:bottom-6 sm:right-6"
    >
      <WhatsAppIcon className="size-6" />
    </a>
  );
}
