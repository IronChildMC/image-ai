const VISION_MODEL = "@cf/moondream/moondream3.1-9B-A2B";
const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

function corsHeaders(origin, allowed) {
  const permitted = allowed === "*" || origin === allowed;
  return {
    "Access-Control-Allow-Origin": permitted ? (allowed === "*" ? "*" : allowed) : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {"Content-Type":"application/json; charset=utf-8", ...headers}
  });
}
function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== "string" || !/^data:image\/(png|jpeg|webp);base64,/i.test(dataUrl)) {
    throw new Error("Formato de imagen no válido. Usa PNG, JPG o WEBP.");
  }
  const [meta, encoded] = dataUrl.split(",");
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i=0; i<binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const mime = meta.match(/^data:(.*?);base64$/i)?.[1] || "image/jpeg";
  if (bytes.byteLength > 3_000_000) throw new Error("La imagen enviada supera los 3 MB.");
  return new Blob([bytes], {type:mime});
}
function getText(result) {
  if (typeof result === "string") return result;
  if (typeof result?.response === "string") return result.response;
  if (typeof result?.result === "string") return result.result;
  if (typeof result?.description === "string") return result.description;
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(x => x.text || "").join("\n");
  return "";
}
function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i=0; i<bytes.length; i+=chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i+chunk));
  }
  return btoa(binary);
}
function extractImageBytes(result) {
  if (result instanceof Uint8Array) return result;
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  if (result?.image instanceof Uint8Array) return result.image;
  if (result?.image instanceof ArrayBuffer) return new Uint8Array(result.image);
  if (ArrayBuffer.isView(result?.image)) return new Uint8Array(result.image.buffer);
  return null;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "*";
    const headers = corsHeaders(origin, allowed);

    if (request.method === "OPTIONS") return new Response(null, {status:204, headers});
    if (allowed !== "*" && origin !== allowed && request.method !== "GET") {
      return json({error:"Origen no autorizado."}, 403, headers);
    }
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return json({status:"ok",service:"Estudio AI Worker",visionModel:VISION_MODEL},200,headers);
    }
    if (request.method !== "POST") return json({error:"Método no permitido."},405,headers);

    try {
      const body = await request.json();

      if (url.pathname === "/analyze") {
        const image = dataUrlToBlob(body.image);
        const imageData = `data:${image.type};base64,${bytesToBase64(new Uint8Array(await image.arrayBuffer()))}`;
        const name = String(body.name || "imagen").slice(0,120);
        const result = await env.AI.run(VISION_MODEL, {
          messages: [
            {role:"system",content:"Eres un analista visual experto. Describe de forma concreta lo que se ve y, especialmente, las decisiones estéticas: estilo artístico, paleta de color, iluminación, composición, perspectiva, formas, líneas, texturas, nivel de detalle, ambiente y elementos recurrentes. No inventes detalles que no estén visibles. Responde en español, en un solo texto estructurado y conciso."},
            {role:"user",content:[
              {type:"text",text:`Analiza esta imagen llamada "${name}". Separa claramente el contenido representado de su estilo visual.`},
              {type:"image_url",image_url:{url:imageData,detail:"high"}}
            ]}
          ],
          max_completion_tokens: 550,
          temperature: 0.25,
          reasoning_effort: "low",
          chat_template_kwargs: {enable_thinking:false}
        });
        const description = getText(result);
        if (!description) throw new Error("Qwen no devolvió una descripción. Revisa la respuesta del modelo en Cloudflare.");
        return json({description},200,headers);
      }

      if (url.pathname === "/profile") {
        if (!Array.isArray(body.images) || !body.images.length || body.images.length > 12) {
          return json({error:"Se necesitan entre 1 y 12 descripciones de imágenes."},400,headers);
        }
        const descriptions = body.images.map((item,i) =>
          `${i+1}. ${String(item.name||"Imagen").slice(0,100)}: ${String(item.description||"").slice(0,1800)}`
        ).join("\n\n");
        const result = await env.AI.run(TEXT_MODEL,{
          messages:[
            {role:"system",content:"Eres director de arte y especialista en coherencia visual. Sintetiza análisis de varias imágenes en una guía de estilo reutilizable para un generador de imágenes. Prioriza rasgos compartidos y distingue las características constantes de los elementos que solo aparecen en una imagen. No conviertas los objetos concretos de las referencias en requisitos obligatorios. Escribe en español, con apartados breves: Identidad visual, Paleta, Formas y composición, Iluminación y atmósfera, Texturas y acabado, Reglas de coherencia y Cosas que evitar. No menciones que eres una IA."},
            {role:"user",content:`Crea una guía de estilo común para esta colección (${String(body.zipName||"colección").slice(0,100)}):\n\n${descriptions}`}
          ],
          max_tokens:900,
          temperature:0.25
        });
        const profile=getText(result);
        if(!profile) throw new Error("No se pudo crear el contexto visual.");
        return json({profile},200,headers);
      }

      if (url.pathname === "/generate") {
        const prompt=String(body.prompt||"").trim().slice(0,1800);
        const style=String(body.styleProfile||"").trim().slice(0,6000);
        if(!prompt || !style) return json({error:"Falta la descripción o el contexto visual."},400,headers);
        const width=Math.max(256,Math.min(1920,Number(body.width)||1024));
        const height=Math.max(256,Math.min(1920,Number(body.height)||1024));
        const refs=Array.isArray(body.referenceImages)?body.referenceImages.slice(0,4):[];

        const form=new FormData();
        form.append("prompt",`Create a new original image. Follow the visual style of the supplied reference images, not their exact subjects. Maintain consistent art direction.\n\nSTYLE GUIDE:\n${style}\n\nNEW IMAGE REQUEST:\n${prompt}\n\nKeep the same visual language, palette, linework, lighting, texture and composition principles. The requested subject and scene must be new.`);
        form.append("width",String(width));
        form.append("height",String(height));
        form.append("guidance","4");
        for(let i=0;i<refs.length;i++){
          const blob=dataUrlToBlob(refs[i]);
          form.append(`input_image_${i}`,blob,`reference-${i}.${blob.type==="image/png"?"png":"jpg"}`);
        }
        const wrapped=new Response(form);
        const result=await env.AI.run(IMAGE_MODEL,{
          multipart:{body:wrapped.body,contentType:wrapped.headers.get("content-type")}
        });
        const bytes=extractImageBytes(result);
        if(!bytes) {
          if(typeof result?.image==="string") return json({image:result.image.replace(/^data:image\/\w+;base64,/,"")},200,headers);
          throw new Error("El modelo de imagen no devolvió datos binarios. Revisa el modelo y la respuesta en Cloudflare.");
        }
        return json({image:bytesToBase64(bytes)},200,headers);
      }

      return json({error:"Ruta no encontrada."},404,headers);
    } catch (error) {
      return json({error:error?.message || "Error interno del Worker."},500,headers);
    }
  }
};
