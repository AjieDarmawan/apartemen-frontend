/* eslint-disable @next/next/no-img-element -- aset logo statis kecil di /public */

/**
 * Identitas merek MKASIR Rent, sama dengan aplikasi mobile (mobile/lib/widgets/brand_logo.dart):
 * ikon mesin kasir hijau + "M" kuning, wordmark "MKASIR" (M kuning, Poppins, tracking lebar) + badge "RENT".
 */
export const BRAND_NAME = 'MKASIR Rent';

export function BrandMark({ size = 34, circle = false }: { size?: number; circle?: boolean }) {
  return <img src={circle ? '/brand/logo_icon_circle.png' : '/brand/logo_mark.png'} alt="" width={size} height={size}
    className="brand-mark" style={{ width: size, height: size, borderRadius: circle ? '50%' : size * 0.24 }} />;
}

export function BrandWordmark({ size = 18, onDark = false, rent = true }: { size?: number; onDark?: boolean; rent?: boolean }) {
  return <span className={`wordmark${onDark ? ' on-dark' : ''}`} style={{ fontSize: size }} aria-label={rent ? BRAND_NAME : 'MKASIR'}>
    <span aria-hidden><b className="m">M</b>KASIR</span>
    {rent && <span className="rent" aria-hidden>RENT</span>}
  </span>;
}
