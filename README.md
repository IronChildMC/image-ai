# ESTUDIO AI — GitHub Pages + Cloudflare Workers AI

## Qué hace
1. El usuario sube un ZIP con imágenes. El ZIP se abre localmente en el navegador.
2. La app analiza hasta 12 imágenes con Llama 3.2 Vision.
3. Gemma sintetiza los análisis en una guía de estilo editable.
4. FLUX.2 Klein genera una imagen nueva usando la guía y hasta cuatro imágenes reales como referencias.
5. La guía se guarda en el navegador. Las referencias visuales se conservan en memoria mientras la página está abierta.

## Archivos
- `index.html`: frontend para GitHub Pages.
- `worker.js`: API y llamadas a Workers AI.
- `wrangler.toml`: configuración del Worker y binding AI.

## 1. Crear el Worker
1. En Cloudflare, crea un Worker llamado `estudio-style-ai`.
2. Activa el binding de Workers AI llamado `AI`, o despliega este proyecto con Wrangler.
3. Si usas Wrangler:
   - Instala Node.js.
   - En esta carpeta ejecuta `npx wrangler login`.
   - Cambia `ALLOWED_ORIGIN` en `wrangler.toml` por el origen de tu GitHub Pages.
   - Ejecuta `npx wrangler deploy`.
4. La primera vez que uses `@cf/meta/llama-3.2-11b-vision-instruct`, Cloudflare puede pedir que aceptes la licencia de Meta. Haz la aceptación inicial siguiendo la documentación oficial del modelo.
5. Copia la URL del Worker, por ejemplo `https://estudio-style-ai.TU-SUBDOMINIO.workers.dev`.

## 2. Configurar GitHub Pages
1. Abre `index.html`.
2. Busca esta línea:
   `const API_URL = "PEGA_AQUI_LA_URL_DE_TU_WORKER";`
3. Sustituye el texto por la URL real de tu Worker.
4. Cambia `ALLOWED_ORIGIN` en `wrangler.toml` por el origen exacto de GitHub Pages, sin la ruta `/repositorio/`.
   - Sitio de usuario: `https://usuario.github.io`
   - Proyecto: también se usa el origen `https://usuario.github.io`, no `https://usuario.github.io/repositorio`
5. Sube `index.html` al repositorio de GitHub y activa GitHub Pages.

## 3. Uso
1. Abre la web.
2. Sube un ZIP con imágenes.
3. Pulsa **Analizar imágenes**.
4. Revisa y, si quieres, edita la guía de estilo.
5. Escribe la nueva imagen y pulsa **Generar imagen**.
6. Descarga el resultado.

## Notas y límites
- Máximo 12 imágenes por ZIP.
- Se admiten PNG, JPG, JPEG, WEBP y GIF. Los GIF se analizan como imagen estática.
- Hasta cuatro referencias se envían a FLUX.2 Klein; se redimensionan a menos de 512 px en el navegador.
- La guía se guarda en `localStorage`; las referencias requieren mantener la página abierta y volver a subir el ZIP tras recargar.
- Workers AI tiene consumo sujeto a las condiciones y límites de tu cuenta Cloudflare. No es una promesa de uso ilimitado o gratuito.
- La comprobación CORS limita los navegadores que pueden llamar al Worker, pero CORS no es autenticación: un usuario puede llamar a la URL directamente desde otro cliente. Para publicar la app a más gente, añade rate limiting en Cloudflare.
- La app envía las imágenes elegidas a Cloudflare para inferencia; el ZIP completo no se sube como archivo.

## Modelos usados
- `@cf/meta/llama-3.2-11b-vision-instruct` — análisis de imagen.
- `@cf/google/gemma-4-26b-a4b-it` — síntesis del contexto.
- `@cf/black-forest-labs/flux-2-klein-4b` — generación con múltiples referencias.

Documentación:
- https://developers.cloudflare.com/workers-ai/
- https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
- https://developers.cloudflare.com/changelog/post/2026-01-15-flux-2-klein-4b-workers-ai/
