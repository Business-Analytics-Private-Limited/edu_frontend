'use client';
/**
 * Up to five colors of the logo, to click as the brand color. The browser reads them from the
 * picture (a small copy on a canvas); white, black and gray are left out.
 */
import { useEffect, useState } from 'react';

const SIZE = 64;

/** The most used clear colors of the picture, as "#rrggbb", each unlike the others. */
function colorsIn(image: HTMLImageElement): string[] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const draw = canvas.getContext('2d');
  if (!draw) return [];
  draw.drawImage(image, 0, 0, SIZE, SIZE);
  const { data } = draw.getImageData(0, 0, SIZE, SIZE);
  // Nearly equal colors are counted together (steps of 32), and averaged.
  const groups = new Map<string, { n: number; rgb: [number, number, number] }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, alpha] = data.slice(i, i + 4);
    if (alpha < 200 || Math.max(r, g, b) - Math.min(r, g, b) < 40) continue;
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const group = groups.get(key) ?? { n: 0, rgb: [0, 0, 0] };
    group.n++;
    group.rgb = [group.rgb[0] + r, group.rgb[1] + g, group.rgb[2] + b];
    groups.set(key, group);
  }
  const chosen: number[][] = [];
  for (const { n, rgb } of [...groups.values()].sort((a, b) => b.n - a.n)) {
    const color = rgb.map((sum) => Math.round(sum / n));
    const unlike = (other: number[]) => Math.hypot(...color.map((part, i) => part - other[i])) > 70;
    if (n >= 12 && chosen.every(unlike)) chosen.push(color);
    if (chosen.length === 5) break;
  }
  return chosen.map((c) => `#${c.map((part) => part.toString(16).padStart(2, '0')).join('')}`);
}

export function LogoColors({
  src,
  value,
  onPick,
}: {
  /** The logo's address in this app (another site's picture can't be read). */
  src: string;
  value: string;
  onPick: (color: string) => void;
}) {
  const [colors, setColors] = useState<string[]>([]);
  useEffect(() => {
    const image = new Image();
    image.onload = () => setColors(colorsIn(image));
    image.src = src;
    return () => {
      image.onload = null;
    };
  }, [src]);
  if (colors.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      From the logo:
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onPick(color)}
          aria-label={`Use ${color}`}
          aria-pressed={value === color}
          title={color}
          className="size-7 rounded-full border shadow-sm ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-ring"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}
