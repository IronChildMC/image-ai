# ESTUDIO AI — GitHub Pages + Cloudflare Workers AI

## Cambio importante de esta versión
El análisis visual usa `@cf/qwen/qwen3.8-27b` en lugar del modelo de Meta que pedía aceptar una licencia con una declaración incompatible con usuarios domiciliados en la UE. Qwen 3.8 27B admite entradas de texto e imagen en Workers AI.

## Archivos
- `index.html`: frontend de GitHub Pages. Ya apunta a `https://image-ai.javiercocagalvez.workers.dev`.
- `worker.js`: API del Worker.
- `wrangler.toml`: binding AI y origen permitido.

## Actualizar el Worker existente
1. Abre Cloudflare Dashboard → Workers & Pages → `image-ai`.
2. Entra en Edit code (o reemplaza el archivo desde tu flujo Wrangler).
3. Sustituye el contenido de `worker.js` por el de este ZIP.
4. Comprueba que el Worker tiene el binding de Workers AI llamado `AI`.
5. En Variables and Secrets, configura `ALLOWED_ORIGIN` como `https://ironchildmc.github.io` si publicas bajo ese dominio.
6. Guarda y despliega.

## GitHub Pages
No hace falta cambiar `index.html` si ya está publicado con la URL correcta. Si usas otro repositorio, sube el `index.html` de este ZIP a la raíz del repositorio de Pages.

## Flujo
1. Sube un ZIP con PNG, JPG, JPEG, WEBP o GIF.
2. La web extrae hasta 12 imágenes localmente.
3. Cada imagen se envía al Worker para que Qwen analice su contenido y estética.
4. Gemma sintetiza las descripciones en una guía de estilo editable.
5. FLUX.2 Klein genera una imagen nueva usando la guía y hasta cuatro imágenes de referencia.

## Importante
- Qwen 3.8 27B es un modelo de Workers AI marcado como compatible con visión. Consulta disponibilidad, precios y límites en la cuenta Cloudflare.
- La guía se guarda en el navegador; las referencias se mantienen en memoria mientras la página está abierta.
- CORS restringe llamadas desde otros orígenes en navegadores, pero no es autenticación ni evita llamadas directas al endpoint.
