/** Nomor HP Indonesia untuk wa.me (0812…, 812…, +62 812… jadi 62812…), atau null bila bukan nomor HP. */
export function whatsappNumber(phone: string | null | undefined) {
  const raw = (phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && !digits.startsWith('62')) return digits.length >= 9 ? digits : null;
  const local = digits.replace(/^(620|62|0)/, '');
  return /^8\d{7,12}$/.test(local) ? `62${local}` : null;
}

export const whatsappUrl = (number: string, text?: string) => `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

/** Nomor telepon yang bisa diklik: WhatsApp untuk nomor HP, telepon untuk nomor kantor. */
export function PhoneLink({ phone, text }: { phone: string | null | undefined; text?: string }) {
  if (!phone) return <>—</>;
  const number = whatsappNumber(phone);
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return number
    ? <a href={whatsappUrl(number, text)} target="_blank" rel="noopener noreferrer" title="Chat lewat WhatsApp" onClick={stop}>{phone}</a>
    : <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} onClick={stop}>{phone}</a>;
}
