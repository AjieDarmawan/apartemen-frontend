/* eslint-disable @next/next/no-img-element -- ikon statis kecil, tidak perlu next/image */

/**
 * Ikon ilustrasi 3D (Microsoft Fluent Emoji 3D, lisensi MIT: public/icons3d/LICENSE-fluentui-emoji.txt).
 * Set yang sama dengan aplikasi mobile (mobile/assets/icons3d). File PNG 96px di public/icons3d/.
 */
export const ICONS_3D = [
  'house', 'spiral-calendar', 'calendar', 'door', 'people-hugging', 'office-building', 'classical-building',
  'shield', 'key', 'luggage', 'identification-card', 'hammer-and-wrench', 'credit-card', 'money-bag', 'bar-chart',
  'bell', 'gear', 'desktop-computer', 'package', 'receipt', 'chart-increasing', 'magnifying-glass-tilted-left',
] as const;
export type Icon3DName = (typeof ICONS_3D)[number];

export function Icon3D({ name, size = 22, className = '' }: { name: Icon3DName; size?: number; className?: string }) {
  return <img src={`/icons3d/${name}.png`} width={size} height={size} alt="" aria-hidden draggable={false}
    className={`icon3d ${className}`.trim()} decoding="async" />;
}
