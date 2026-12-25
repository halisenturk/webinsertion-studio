# Webinsertion Studio: the tools behind a designer's portfolio

I am also a freelance graphic designer. My portfolio site shows printed work as it exists in reality: menus whose pages turn, cards
seen from both sides, signs on a wall, at their **true size**. This repository holds the production tools behind it.

![An open A4 booklet and three business cards, rendered by the code in this repository](docs/mockup.jpg)

*Rendered by [`blender/example.py`](blender/example.py) with invented pages. No client work is shown here.*

> **Built with Claude Code**, an AI coding assistant that wrote much of the code. The design work, the art direction and every approval are mine.

The site has 303 static pages in French, Turkish and English, 70 works, no ready-made theme and no interface library.
It can be seen at a [temporary address](https://halisenturk.github.io/en/) until its own domain is ready.

## From a print file to a web page

![Flow chart: print file, prepare, 3D scene, check, render, static page](docs/flow-wide.svg)

This chart is drawn by [`diagrams/flow.ts`](diagrams/flow.ts), one of the tools below.

## The tools

### Mock-ups built by code · [`blender/`](blender)

Usual mock-up files are bought, and everything in them has an approximate size. Here each scene is a few lines of Python for Blender.
One unit is 100 mm, so an A4 page and a business card are right next to each other without judging by eye.

- [`mockup.py`](blender/mockup.py): paper that bends out of the fold, cards, a studio with the same light for every print, and a camera
  that frames the subject by itself.
- [`scene_check.py`](blender/scene_check.py): **looks at a scene before rendering it.** Do two objects cut through each other? Is
  something outside the picture? A render takes minutes, this takes a second.

```bash
python3 blender/pages.py                               # draws the two example pages (needs Pillow)
blender -b -P blender/example.py                       # checks, then renders docs/mockup.png on the CPU
blender -b -P blender/example.py -- --broken           # pushes a card into the paper: refused, nothing is rendered
```

### Diagrams without a library · [`diagrams/flow.ts`](diagrams/flow.ts)

A flow chart is a list of boxes and arrows. At build time it becomes SVG, twice: left to right for wide screens,
[top to bottom for phones](docs/flow-tall.svg). The browser loads no script, colours follow light and dark mode, and a misspelled box name stops the build.

```bash
node diagrams/example.ts                               # Node 22.18 or newer
```

### Screenshots of a live site · [`screenshots/capture.mjs`](screenshots/capture.mjs)

Desktop, phone and full page, ready for a screen in a mock-up. It speaks the DevTools protocol to headless Chrome directly: no Puppeteer,
no dependency. It scrolls first, so lazy images are there, and hides chat buttons and cookie bars that would be stamped across the page.

```bash
node screenshots/capture.mjs https://example.com example ./out
```

## Rules that keep it working

- **Originals are read-only.** Everything else can be rebuilt from them.
- **Check first, render later.** Three renders run side by side on a [home server](https://github.com/halisenturk/homelab) without a usable GPU, so a mistake costs time.
- **Every language or nothing.** The French sentence is the key of its translation. When it changes, the build stops until the translation
  is renewed, so a translation cannot grow old in silence.

These are readable rewrites of the tools I use, reduced to what works on its own. Tested with Blender 5.2, Node 22 and Chrome on Ubuntu.

## En français

Les outils de production derrière mon portfolio de graphiste. Les imprimés y sont montrés en 3D à leurs dimensions réelles, à partir de scènes
écrites en Python pour Blender ; un contrôle repère les objets qui se traversent avant de lancer le calcul. Les schémas sont dessinés en SVG à la
construction du site, sans bibliothèque, et les captures d'écran sont prises en pilotant Chrome directement. Aucun travail de client n'apparaît ici.

## License

[MIT](LICENSE)
