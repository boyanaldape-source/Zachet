import { mkdirSync, cpSync, existsSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

mkdirSync('public/icons', { recursive: true });

function distance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

for (const size of [192, 512]) {
  const png = new PNG({ width: size, height: size });

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      const tick = Math.min(
        distance(u, v, 0.32, 0.51, 0.45, 0.64),
        distance(u, v, 0.45, 0.64, 0.68, 0.37)
      ) < 0.038;

      const circle = Math.hypot(u - 0.5, v - 0.5) < 0.38;
      const color = tick ? [16, 20, 30] : circle ? [147, 230, 185] : [16, 20, 30];

      png.data.set([...color, 255], (y * size + x) * 4);
    }
  }

  writeFileSync(`public/icons/icon-${size}.png`, PNG.sync.write(png));
}

mkdirSync('public/pdf-assets', { recursive: true });

for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
  const source = `node_modules/pdfjs-dist/${folder}`;
  if (existsSync(source)) {
    cpSync(source, `public/pdf-assets/${folder}`, { recursive: true });
  }
}
