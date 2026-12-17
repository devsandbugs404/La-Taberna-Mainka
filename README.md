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
- `src/pages/index.astro` — la página (portada, la caña, historia, las famosas, carta con platos 3D, brasa y menús, postres, contacto).
- `src/components/Famosas.astro` — escenario de "Las famosas" (remolino, tostas, ruletas, huevos rotos).
- `src/components/Logo.astro` — sello vectorial reconstruido; sustituir por el SVG original del cliente si lo tiene.
- `src/scripts/main.js` — todas las animaciones.
- `src/styles/global.css` — estilos.
- `src/pages/privacidad.astro` — privacidad y aviso legal.

## Platos 3D de la carta (`src/scripts/scenes3d.js`)
Todo está hecho con Three.js de forma procedural (geometría y texturas por código, sin modelos externos). Cinco platos se montan pieza a pieza con el scroll dentro de su sección de la carta; el bloque se queda fijo mientras se monta y cada pieza enseña su nombre:
- **Especialidades de barra:** tosta de bacalao gratinado (pan, bacalao, gratinado).
- **De la tierra:** papas remolino, que se enroscan trozo a trozo en el pincho.
- **Ruletas:** Ruleta Mianka (fuente de barro y las siete raciones).
- **Nuestras carnes:** hamburguesa de entraña, capa a capa.
- **Postres:** tarta de queso que se recompone en 8 porciones y al final saca una porción hacia ti.

Rendimiento:
- Un solo lienzo WebGL para toda la web: lo usa el plato que está en pantalla. Los demás enseñan su foto fija (`public/img/plato-*.webp`), que también se ve si el dispositivo no tiene WebGL.
- Cada escena se prepara un poco antes de llegar y solo se dibuja la que se ve.
- La calidad se ajusta sola según el dispositivo (resolución, sombras, texturas HD o SD) y baja la resolución si un móvil no llega a 60 fps.
- Las texturas están pre-generadas en `public/3d/hd` y `public/3d/sd`. Si se cambia alguna textura en el código, hay que regenerarlas: crear una página temporal que ponga `window.__BAKE = true` antes de importar `scenes3d.js` y llame a `bakeAll()`, guardar cada imagen que devuelve como WebP (`sd` = mitad de tamaño) y borrar la página.

## Fotografías (sustitutas, cambiar por fotos del local)
Las fotos están en `public/img/`. Son de Pexels (licencia libre de Pexels, sin atribución obligatoria) y se usan como sustitutas hasta tener fotos propias de la taberna: no son de sus platos ni de su local.
- `tirando.webp` / `c-cana.webp` — caña tirándose y caña rebosando (Pexels 15138585 / 5538222)
- `c-remolino.webp` — papas en espiral (Pexels 8250434)
- `c-tostas.webp`, `c-tosta1/2`, `c-croqueta`, `c-croquetas-plato`, `c-bravas`, `r-mesa` — mesa de raciones (Pexels 33389174)
- `r-huevos.webp` — huevos rotos (Pexels 27905915)
- `tarta.webp` — tarta de queso (Pexels 6205868)
- `barra.webp` (portada) y `brasa.webp` — barra de tapas y carne a la brasa (Pexels, sustitutas)
- `mapa.webp` — © OpenStreetMap contributors (ODbL; la atribución aparece sobre el mapa y debe mantenerse)

Los recortes `c-*.webp` tienen fondo transparente. Si se cambian por fotos propias, conviene recortar el plato igual (fondo transparente) para que flote sobre el color de cada sección.

## Pendiente de confirmar con el local
- Horario: la web actual no lo publica. Rellenar `info.horario` en `src/data/taberna.js`.
- La carta se transcribió de las imágenes de la web actual (había dos versiones de la página de entrantes; se usó la más reciente). Revisar precios antes de publicar.
- "Pincho moruno / pincho andaluz (3,50 €)" solo aparecía en la versión antigua de la carta y no se ha incluido.
- La cifra de años se calcula sola (año actual − 1987).

Accesibilidad: con "reducir movimiento" activado en el sistema, se desactivan scroll suave, fijados y animaciones, y se muestra todo el contenido.
