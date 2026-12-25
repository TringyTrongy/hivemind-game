// Draws a level map with boxes instead of typing it. Coordinates are the world's own:
// box(x0, y0, x1, y1) covers x0 <= x < x1, y0 <= y < y1.
export function drawMap(w, h, fill = '#') {
  const rows = Array.from({ length: h }, () => Array(w).fill(fill));
  const d = {
    box(x0, y0, x1, y1, ch = '.') {
      for (let r = Math.max(0, y0); r < Math.min(h, y1); r++) for (let c = Math.max(0, x0); c < Math.min(w, x1); c++) rows[r][c] = ch;
      return d;
    },
    // A catwalk one row thick.
    walk: (x0, x1, y, ch = '=') => d.box(x0, y, x1, y + 1, ch),
    // A ladder from the floor line `foot` up to the floor line `top`; it carries weight where it passes a floor.
    ladder(x, top, foot) { d.box(x, top, x + 1, foot, 'H'); rows[top][x] = 'h'; return d; },
    rows: () => rows.map((r) => r.join('')),
  };
  return d;
}

// Short forms for the `entities` list.
export const mark = (id, x, y) => ({ type: 'mark', id, x, y });
export const zone = (id, x0, y0, x1, y1) => ({ type: 'zone', id, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
export const door = (id, kind, x0, y0, x1, y1, more) => ({ type: 'door', id, kind, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, ...more });
export const human = (id, kind, x, y, more) => ({ type: 'human', id, kind, x, y, ...more });
export const prop = (kind, x, y, more) => ({ type: 'prop', id: `${kind}@${x},${y}`, kind, x, y, ...more });
export const lamp = (id, kind, x, y, more) => ({ type: 'lamp', id, kind, x, y, ...more });
export const deco = (kind, x, y, w = 1, h = 1, more) => ({ type: 'deco', kind, x, y, w, h, ...more });
export const device = (type, id, x, y, label, act, more) => ({ type, id, x, y, label, do: act, ...more });
