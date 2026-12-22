# Automixa website

Static site, no build step (HTML/CSS/JS, GSAP + Lenis + Three.js from jsDelivr). Served by GitHub Pages from `main`.
Run locally: `python3 -m http.server 4173`, then open http://localhost:4173.

- Set the WhatsApp number in `js/main.js` (`CONFIG.whatsapp`). While it is empty the form copies the message and opens an Instagram DM.
- `js/stage.js`: the 3D desk. Camera shots per section are in `SHOTS`; a section picks one with `data-shot`.
- `js/main.js`: scroll logic, loader, form.
- `?q=hi` / `?q=lo` locks render quality (otherwise it adapts to the device).

## Rebuilding the desk
1. `python3 src3d/layout.py`: control positions, shared by the artwork, the model and the site.
2. Screenshot `src3d/panel.html#plate` (4096x2112), `#bridge` (4096x666), `#vu` (512x384) into `assets/3d/*.webp`.
3. `PH=<poly haven dir> OUT=<out dir> src3d/run.sh src3d/console.py log` builds `console_raw.glb` and the AO bakes in Blender.
4. `gltf-transform webp` then `gltf-transform meshopt` gives `assets/3d/console.glb`.

## Asset credits (all CC0, Poly Haven)
American Walnut Veneer, Fabric Leather 02, Studio Small 09 HDRI, Vintage Video Camera, Megaphone 01. The console itself is original.
