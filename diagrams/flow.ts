// Draws a flow chart as SVG at build time: boxes on a grid, arrows between them. No library, nothing to load in the browser.
//
// The same description is drawn twice: left to right for wide screens, top to bottom for phones. CSS shows one of the two.
// Colours and fonts come from the page (see the classes in the output), so the chart follows light and dark mode.
//
//   node diagrams/example.ts        (Node 22.18 or newer runs TypeScript directly)

export interface Box {
  id: string;
  col: number;
  row?: number;
  title: string;
  note?: string;
  kind?: "me" | "out" | "store";      // a person, something outside, something that stores data
}
export interface Edge { from: string; to: string; label?: string; dashed?: boolean }
export interface Flow { label: string; boxes: Box[]; edges: Edge[]; width?: number; gap?: number }

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Breaks a text into lines. There is no browser at build time to measure it, so an average letter width has to do. */
function wrap(text: string, width: number, size: number): string[] {
  const max = width / (size * 0.535), lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) { lines.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

const round = (n: number) => Number(n.toFixed(1));

export function draw(flow: Flow, tall = false): string {
  const row = (b: Box) => b.row ?? 0;
  const rows = Math.max(...flow.boxes.map(row)) + 1, cols = Math.max(...flow.boxes.map((b) => b.col)) + 1;
  const box = (id: string) => {
    const found = flow.boxes.find((b) => b.id === id);
    if (!found) throw new Error(`${flow.label}: no box called "${id}"`);     // a typo must stop the build
    return found;
  };

  // An arrow that would run across the boxes in between takes a rail outside the row.
  const skips = (e: Edge) => {
    const a = box(e.from), b = box(e.to);
    return row(a) === row(b) && flow.boxes.some((n) => row(n) === row(a) && n.col > a.col && n.col < b.col);
  };
  const rail = flow.edges.some(skips) ? 16 : 0;

  const gapAcross = tall ? 14 : 26;
  const gapAlong = tall ? (flow.edges.some((e) => e.label) ? 44 : 30) : flow.gap ?? 38;
  const width = tall ? Math.min(230, (356 - rail - (rows - 1) * gapAcross) / rows) : flow.width ?? 164;
  const small = tall && rows > 2;
  const titleSize = small ? 13 : 14.5, noteSize = small ? 11.5 : 12.8, pad = small ? 8 : 12;

  const sized = flow.boxes.map((b) => {
    const title = wrap(b.title, width - 2 * pad, titleSize), note = b.note ? wrap(b.note, width - 2 * pad, noteSize) : [];
    return { b, title, note, height: 20 + title.length * (titleSize + 3.5) + note.length * (noteSize + 3) + (note.length ? 3 : 0) };
  });

  // "Along" is the reading direction, "across" the other one. The layout is computed once in these terms; pt() turns it for the page.
  const alongStart: number[] = [], alongSize: number[] = [], acrossStart: number[] = [], acrossSize: number[] = [];
  for (let c = 0, at = 1; c < cols; c++) {
    alongSize[c] = tall ? Math.max(0, ...sized.filter((s) => s.b.col === c).map((s) => s.height)) : width;
    alongStart[c] = at;
    at += alongSize[c] + gapAlong;
  }
  for (let r = 0, at = 1; r < rows; r++) {
    acrossSize[r] = tall ? width : Math.max(0, ...sized.filter((s) => row(s.b) === r).map((s) => s.height));
    acrossStart[r] = at;
    at += acrossSize[r] + gapAcross;
  }
  const along = alongStart[cols - 1] + alongSize[cols - 1] + 1, across = acrossStart[rows - 1] + acrossSize[rows - 1] + 1 + rail;
  const pt = (m: number, x: number) => (tall ? `${round(x)} ${round(m)}` : `${round(m)} ${round(x)}`);
  const place = (b: Box) => {
    const r = row(b), start = alongStart[b.col], low = acrossStart[r];
    return { col: b.col, row: r, start, end: start + alongSize[b.col], low, high: low + acrossSize[r], mid: low + acrossSize[r] / 2, centre: start + alongSize[b.col] / 2 };
  };

  // Each chart needs its own arrow head id: a marker inside a hidden SVG is not drawn, so the two versions cannot share one.
  const head = `${tall ? "tall" : "wide"}-${flow.boxes.map((b) => b.id).join("-")}`;
  let svg = "";
  for (const e of flow.edges) {
    const A = place(box(e.from)), B = place(box(e.to));
    let path: string, labelAlong: number, labelAcross: number;
    if (skips(e)) {
      const y = A.high + rail - 2;
      path = `M${pt(A.centre, A.high)}L${pt(A.centre, y)}L${pt(B.centre, y)}L${pt(B.centre, B.high)}`;
      [labelAlong, labelAcross] = [A.centre, y];
    } else if (A.col < B.col) {                                    // forward, with a step when the row changes
      const turn = B.start - gapAlong / 2;
      path = A.row === B.row ? `M${pt(A.end, A.mid)}L${pt(B.start, B.mid)}`
        : `M${pt(A.end, A.mid)}L${pt(turn, A.mid)}L${pt(turn, B.mid)}L${pt(B.start, B.mid)}`;
      [labelAlong, labelAcross] = [A.row === B.row ? (A.end + B.start) / 2 : turn, B.mid];
    } else if (A.col === B.col) {                                  // same column
      const up = B.row < A.row, from = up ? A.low : A.high, to = up ? B.high : B.low;
      path = `M${pt(A.centre, from)}L${pt(A.centre, to)}`;
      [labelAlong, labelAcross] = [A.centre, (from + to) / 2];
    } else if (A.row === B.row) {                                  // backward in the same row: around the outside
      const y = A.high + gapAcross / 2, direct = A.col - B.col === 1;
      path = direct ? `M${pt(A.start, A.mid)}L${pt(B.end, B.mid)}`
        : `M${pt(A.centre, A.high)}L${pt(A.centre, y)}L${pt(B.centre, y)}L${pt(B.centre, B.high)}`;
      [labelAlong, labelAcross] = direct ? [(A.start + B.end) / 2, A.mid] : [(A.centre + B.centre) / 2, y];
    } else if (B.row > A.row) {                                    // backward and down
      path = `M${pt(A.centre, A.high)}L${pt(A.centre, B.mid)}L${pt(B.end, B.mid)}`;
      [labelAlong, labelAcross] = [A.centre, B.mid];
    } else {                                                       // backward and up
      path = `M${pt(A.start, A.mid)}L${pt(B.centre, A.mid)}L${pt(B.centre, B.high)}`;
      [labelAlong, labelAcross] = [B.centre, A.mid];
    }
    svg += `<path d="${path}"${e.dashed ? ' class="dashed"' : ""} marker-end="url(#${head})"/>`;
    if (e.label) svg += tall
      ? `<text class="edge" x="${round(labelAcross + 7)}" y="${round(labelAlong + 4)}">${escape(e.label)}</text>`
      : `<text class="edge" text-anchor="middle" x="${round(labelAlong)}" y="${round(labelAcross - 7)}">${escape(e.label)}</text>`;
  }

  for (const { b, title, note, height } of sized) {
    const r = row(b), x = tall ? acrossStart[r] : alongStart[b.col], y = tall ? alongStart[b.col] : acrossStart[r];
    const h = tall ? alongSize[b.col] : acrossSize[r];
    let line = y + (h - height) / 2 + 10 + titleSize - 1.5;        // text centred in the box
    svg += `<g${b.kind ? ` class="${b.kind}"` : ""}><rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(h)}"/>`;
    for (const t of title) { svg += `<text class="title" style="font-size:${titleSize}px" x="${round(x + pad)}" y="${round(line)}">${escape(t)}</text>`; line += titleSize + 3.5; }
    line += 1;
    for (const t of note) { svg += `<text class="note" style="font-size:${noteSize}px" x="${round(x + pad)}" y="${round(line)}">${escape(t)}</text>`; line += noteSize + 3; }
    svg += "</g>";
  }

  const [w, h] = tall ? [across, along] : [along, across];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="flow ${tall ? "tall" : "wide"}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" style="max-width:${Math.ceil(w)}px" role="img" aria-label="${escape(flow.label)}">`
    + `<defs><marker id="${head}" viewBox="0 0 8 8" refX="7.4" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1L7 4L1 7" fill="none"/></marker></defs>${svg}</svg>`;
}
