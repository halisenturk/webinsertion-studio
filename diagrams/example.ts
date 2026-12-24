// node diagrams/example.ts  → docs/flow-wide.svg, docs/flow-tall.svg
import fs from "node:fs";
import { draw, type Flow } from "./flow.ts";

const production: Flow = {
  label: "From a print file to the page",
  width: 158,
  gap: 34,
  boxes: [
    { id: "pdf", col: 0, title: "Print file", note: "PDF, image or video", kind: "store" },
    { id: "prep", col: 1, title: "Prepare", note: "textures, web images" },
    { id: "scene", col: 2, title: "3D scene", note: "real dimensions" },
    { id: "check", col: 3, title: "Check", note: "overlaps, framing" },
    { id: "render", col: 4, title: "Render", note: "Blender, CPU" },
    { id: "page", col: 5, title: "Static page", note: "Astro, two languages", kind: "out" },
  ],
  edges: [
    { from: "pdf", to: "prep" }, { from: "prep", to: "scene" }, { from: "scene", to: "check" },
    { from: "check", to: "scene", dashed: true }, { from: "check", to: "render" }, { from: "render", to: "page" },
    { from: "prep", to: "page" },
  ],
};

// On the site these rules live in the style sheet. A stand-alone file has to carry them.
const style = `<style>.flow{background:#fff}.flow rect{fill:#fff;stroke:#1d1d1b;stroke-width:1.2}.flow path{fill:none;stroke:#1d1d1b;stroke-width:1.2}`
  + `.flow .dashed{stroke-dasharray:4 4}.flow text{font-family:system-ui,sans-serif;fill:#1d1d1b}.flow .title{font-weight:600}.flow .note,.flow .edge{fill:#5c5c58}`
  + `.flow .store rect{fill:#f1efe9}.flow .out rect{stroke-dasharray:2 3}.flow .me rect{stroke-width:2.4}</style>`;

const docs = new URL("../docs/", import.meta.url);
for (const tall of [false, true])
  fs.writeFileSync(new URL(`flow-${tall ? "tall" : "wide"}.svg`, docs), draw(production, tall).replace("<defs>", style + "<defs>"));
