// Hijau MKASIR, sama dengan default di backend (users.appearance_accent).
export const DEFAULT_ACCENT = '#20945c';
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const rgb = (hex: string) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));

function luminance(channels: number[]) {
  const linear = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrastingAccent(channels: number[], surface: string, toward: number) {
  const surfaceLuminance = luminance(rgb(surface));
  for (let amount = 0; amount <= 100; amount++) {
    const mixed = channels.map((channel) => Math.round(channel + (toward - channel) * amount / 100));
    const mixedLuminance = luminance(mixed);
    const ratio = (Math.max(mixedLuminance, surfaceLuminance) + 0.05) / (Math.min(mixedLuminance, surfaceLuminance) + 0.05);
    if (ratio >= 4.5) return `rgb(${mixed.join(' ')})`;
  }
  return toward === 0 ? '#000000' : '#ffffff';
}

export function accentTokens(hex: string) {
  const channels = rgb(HEX_COLOR.test(hex) ? hex : DEFAULT_ACCENT);
  return {
    light: contrastingAccent(channels, '#eff5f1', 0),
    dark: contrastingAccent(channels, '#293a31', 255),
  };
}
