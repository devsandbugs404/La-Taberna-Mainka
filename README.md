# Taberna Mianka — web

Web nueva de Taberna Mianka (Bar & Grill, Valladolid, desde 1987). Astro + GSAP (ScrollTrigger) + Lenis.

## Comandos
```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

## Despliegue en Cloudflare
Conectar el repo en Cloudflare (Workers / Pages) con:
- Build command: `npm run build`
- Output directory: `dist`

## Dónde está cada cosa
- `src/data/taberna.js` — TODO el contenido: datos de contacto, historia, carta completa con precios, suplementos y menús cerrados. Para cambiar un precio, solo se toca aquí.
- `src/pages/index.astro` — la página (hero, la caña, historia, carta, brasa y menús, postres, contacto).
- `src/components/Famosas.astro` — escenario de "Las famosas" (remolino, tostas, ruletas, huevos rotos).
- `src/components/Logo.astro` — sello vectorial reconstruido; sustituir por el SVG original del cliente si lo tiene.
- `src/scripts/main.js` — todas las animaciones.
- `src/styles/global.css` — estilos.
- `src/pages/privacidad.astro` — privacidad y aviso legal.

## Fotografías (sustitutas, cambiar por fotos del local)
Las fotos están en `public/img/`. Son de Pexels (licencia libre de Pexels, sin atribución obligatoria) y se usan como sustitutas hasta tener fotos propias de la taberna: no son de sus platos ni de su local.
- `barra.webp` — barra de pinchos (Pexels 24596510)
- `tirando.webp` / `c-cana.webp` — caña tirándose y caña rebosando (Pexels 15138585 / 5538222)
- `c-remolino.webp` — papas en espiral (Pexels 8250434)
- `c-tostas.webp`, `c-tosta1/2`, `c-croqueta`, `c-croquetas-plato`, `c-bravas`, `r-mesa` — mesa de raciones (Pexels 33389174)
- `r-huevos.webp` — huevos rotos (Pexels 27905915)
- `brasa.webp` — chuletón a la brasa (Pexels 19381528)
- `tarta.webp` — tarta de queso (Pexels 6205868)
- `mapa.webp` — © OpenStreetMap contributors (ODbL; la atribución aparece sobre el mapa y debe mantenerse)

Los recortes `c-*.webp` tienen fondo transparente. Si se cambian por fotos propias, conviene recortar el plato igual (fondo transparente) para que flote sobre el color de cada sección.

## Pendiente de confirmar con el local
- Horario: la web actual no lo publica. Rellenar `info.horario` en `src/data/taberna.js`.
- La carta se transcribió de las imágenes de la web actual (había dos versiones de la página de entrantes; se usó la más reciente). Revisar precios antes de publicar.
- "Pincho moruno / pincho andaluz (3,50 €)" solo aparecía en la versión antigua de la carta y no se ha incluido.
- La cifra de años se calcula sola (año actual − 1987).

Accesibilidad: con "reducir movimiento" activado en el sistema, se desactivan scroll suave, fijados y animaciones, y se muestra todo el contenido.
