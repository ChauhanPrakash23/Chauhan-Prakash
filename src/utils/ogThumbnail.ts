import ogBackgroundImg from '../assets/images/portfolio_og_thumbnail_1797748816682.jpg';
import type { PortfolioData } from '../types/portfolio';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load thumbnail background'));
    img.src = src;
  });
}

function getTopLanguages(portfolio: PortfolioData): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const project of portfolio.projects) {
    for (const raw of project.languages ?? []) {
      const label = raw.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { label, count: 1 });
    }
  }
  const ranked = Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 4)
    .map((entry) => entry.label);

  return ranked.length > 0
    ? ranked
    : ['React', 'TypeScript', 'Next.js', 'Node.js'];
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (
          trimmed.length > 0 &&
          ctx.measureText(trimmed).width > maxWidth &&
          trimmed.includes(' ')
        ) {
          trimmed = trimmed.slice(0, trimmed.lastIndexOf(' '));
        }
        lines.push(trimmed === rest ? rest : `${trimmed}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export async function generateShareThumbnailBlob(
  portfolio: PortfolioData
): Promise<Blob> {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }

  // Load clean studio artwork background
  try {
    const bg = await loadImage(ogBackgroundImg);
    const scale = Math.max(width / bg.width, height / bg.height);
    const drawW = bg.width * scale;
    const drawH = bg.height * scale;
    const dx = width - drawW; // Keep right-aligned glass UI panes visible
    const dy = (height - drawH) / 2;
    ctx.drawImage(bg, dx, dy, drawW, drawH);
  } catch {
    ctx.fillStyle = '#090A0E';
    ctx.fillRect(0, 0, width, height);
  }

  // Left-side contrast gradient for razor-sharp typography
  const grad = ctx.createLinearGradient(0, 0, width * 0.72, 0);
  grad.addColorStop(0, 'rgba(9, 10, 14, 0.90)');
  grad.addColorStop(0.65, 'rgba(9, 10, 14, 0.55)');
  grad.addColorStop(1, 'rgba(9, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Accent bar + PORTFOLIO eyebrow
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(76, 120, 36, 6, 3);
  ctx.fill();

  ctx.fillStyle = '#93C5FD';
  ctx.font = '500 16px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('PORTFOLIO', 128, 129);

  // Name (up to 2 lines)
  const name = portfolio.name.trim() || 'Prakash Chauhan';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 72px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
  const nameLines = wrapLines(ctx, name, 540, 2);
  let y = 216;
  for (const line of nameLines) {
    ctx.fillText(line, 76, y);
    y += 80;
  }

  // Role subtitle (up to 2 lines)
  const role = portfolio.role.trim() || 'Full-Stack Web Developer';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 26px "Plus Jakarta Sans", system-ui, sans-serif';
  const roleLines = wrapLines(ctx, role, 520, 2);
  y += 14;
  for (let i = 0; i < roleLines.length; i++) {
    ctx.fillStyle = i === 0 ? '#CBD5E1' : '#94A3B8';
    ctx.fillText(roleLines[i], 76, y);
    y += 38;
  }

  // Subtle divider
  const dividerY = Math.max(442, y + 18);
  ctx.fillStyle = '#334155';
  ctx.fillRect(76, dividerY, 454, 1);

  // Top programming languages
  const langs = getTopLanguages(portfolio);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(langs.join('   ·   '), 76, dividerY + 42);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export thumbnail image'));
      },
      'image/png',
      1
    );
  });
}

export async function downloadShareThumbnail(
  portfolio: PortfolioData
): Promise<void> {
  const blob = await generateShareThumbnailBlob(portfolio);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = portfolio.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'portfolio';
  link.href = url;
  link.download = `${slug}-linkedin-thumbnail.png`;
  link.click();
  URL.revokeObjectURL(url);
}
