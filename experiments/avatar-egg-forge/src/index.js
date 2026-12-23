const BASE = "https://openapi.tripo3d.ai/v3";
const MODEL = "v3.5-20261108";
const MAX_PROMPT = 1024;
const NEGATIVE = "multiple characters, cropped body, extra limbs, missing limbs, detached parts, text, logo, watermark, background scene, props";

const SYSTEM = [
  "You are a precise 3D character art director.",
  "Convert the user's Japanese character description into a concise English text-to-3D prompt.",
  'Return ONLY JSON: {"prompt":"...","negative_prompt":"..."}.',
  "Preserve exact anatomy, number of legs and arms, body plan, locomotion, silhouette, proportions, colors, materials, tail, wings, horns and signature details.",
  "Never turn quadrupeds into bipeds. Never add humanoid anatomy, clothing, armor, accessories or appendages not requested.",
  "Describe one original full-body character, centered, in a neutral three-quarter view, with a clear silhouette and coherent connected geometry.",
  "Use a polished stylized 3D mascot asset appearance. No scene, platform, props, text, logo, watermark or multiple characters.",
  "Keep prompt under 950 characters. Be concrete, not vague."
].join("\n");

const reply = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function fallback(description) {
  const prompt = "Create one original full-body 3D character. Preserve these exact design details: " +
    description +
    ". Keep unspecified details simple. Show the complete character centered in a neutral three-quarter view, with a clear silhouette, coherent connected geometry and polished stylized mascot-asset finish. No scene, props, text, logo or watermark.";
  if (prompt.length > MAX_PROMPT) throw new Error("説明文が長すぎます。Gemma 4接続を有効にするか、説明を短くしてください。");
  return { prompt, negative_prompt: NEGATIVE, planner: "fallback" };
}

function extractText(result) {
  if (typeof result === "string") return result;
  if (typeof result?.response === "string") return result.response;
  if (typeof result?.result === "string") return result.result;
  if (typeof result?.choices?.[0]?.message?.content === "string") return result.choices[0].message.content;
  return "";
}

async function plan(description, env) {
  if (typeof description !== "string" || description.trim().length < 8) return reply({ error: "説明を8文字以上入力してください。" }, 400);
  if (description.length > 3000) return reply({ error: "説明は3000文字以内にしてください。" }, 400);
  if (!env.AI?.run) {
    try { return reply({ ...fallback(description), note: "Gemma 4未接続のため、入力文を残す基本変換を使用しました。" }); }
    catch (error) { return reply({ error: error.message }, 400); }
  }
  try {
    const result = await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: "Create the 3D prompt from this exact design brief. Preserve all explicit constraints:\n\n" + description }
      ],
      temperature: 0.15,
      max_tokens: 700
    });
    let raw = extractText(result).trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
    let data;
    try { data = JSON.parse(raw); }
    catch {
      const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
      if (start < 0 || end <= start) throw new Error("Gemma returned invalid JSON");
      data = JSON.parse(raw.slice(start, end + 1));
    }
    const prompt = typeof data.prompt === "string" ? data.prompt.trim() : "";
    if (prompt.length < 40 || prompt.length > MAX_PROMPT) throw new Error("Prompt length out of range");
    return reply({
      prompt,
      negative_prompt: typeof data.negative_prompt === "string" ? data.negative_prompt.slice(0, 255) : NEGATIVE,
      planner: "gemma-4-26b-a4b-it",
      note: "Gemma 4が設計条件を保つ方針でプロンプトを整理しました。生成結果は3Dプレビューで確認してください。"
    });
  } catch (error) {
    try {
      return reply({ ...fallback(description), note: "Gemma 4の整理に失敗したため、基本変換へ切り替えました: " + error.message });
    } catch (fallbackError) { return reply({ error: fallbackError.message }, 400); }
  }
}

async function tripo(path, env, init = {}) {
  if (!env.TRIPO_API_KEY) throw new Error("TRIPO_API_KEYがWorker Secretに設定されていません。");
  const response = await fetch(BASE + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + env.TRIPO_API_KEY,
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(init.headers || {})
    }
  });
  const raw = await response.text();
  let body;
  try { body = raw ? JSON.parse(raw) : {}; } catch { body = { message: raw.slice(0, 400) }; }
  if (!response.ok || (typeof body.code === "number" && body.code !== 0)) {
    const error = new Error(body.message || body.suggestion || "Tripo API error " + response.status);
    error.status = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw error;
  }
  return body.data ?? body;
}

function validTask(id) {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Assets binding missing", { status: 500 });
    if (!env.APP_PASSWORD) return reply({ error: "APP_PASSWORD Worker Secretが未設定です。" }, 503);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return reply({ error: "許可されていない接続元です。" }, 403);
    if (!safeEqual(request.headers.get("x-app-password") || "", env.APP_PASSWORD)) return reply({ error: "アクセスパスワードが違います。" }, 401);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return reply({ ok: true, planner: Boolean(env.AI), tripoConfigured: Boolean(env.TRIPO_API_KEY), model: MODEL });
      }
      if (url.pathname === "/api/plan" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return reply({ error: "JSONが必要です。" }, 400); }
        return await plan(body.description, env);
      }
      if (url.pathname === "/api/generate" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return reply({ error: "JSONが必要です。" }, 400); }
        const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
        if (prompt.length < 40 || prompt.length > MAX_PROMPT) return reply({ error: "生成プロンプトは40〜1024文字にしてください。" }, 400);
        const result = await tripo("/generation/text-to-model", env, {
          method: "POST",
          body: JSON.stringify({
            model: MODEL,
            prompt,
            negative_prompt: typeof body.negative_prompt === "string" ? body.negative_prompt.slice(0, 255) : NEGATIVE,
            texture: true,
            pbr: true,
            texture_quality: "standard"
          })
        });
        if (!result.task_id) return reply({ error: "Tripoからtask_idが返りませんでした。" }, 502);
        return reply({ task_id: result.task_id, status: "queued", model: MODEL, estimated_cost_jpy: 2.8 });
      }
      const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
      if (taskMatch && request.method === "GET") {
        if (!validTask(taskMatch[1])) return reply({ error: "task_id形式が不正です。" }, 400);
        const task = await tripo("/tasks/" + encodeURIComponent(taskMatch[1]), env);
        return reply({
          task_id: task.task_id,
          status: task.status,
          progress: Number.isFinite(task.progress) ? task.progress : 0,
          output: task.output || null,
          message: task.message || null
        });
      }
      const modelMatch = url.pathname.match(/^\/api\/model\/([^/]+)$/);
      if (modelMatch && request.method === "GET") {
        if (!validTask(modelMatch[1])) return reply({ error: "task_id形式が不正です。" }, 400);
        const task = await tripo("/tasks/" + encodeURIComponent(modelMatch[1]), env);
        const modelUrl = task?.output?.model_url;
        if (task.status !== "success" || typeof modelUrl !== "string") return reply({ error: "モデルはまだ完成していません。" }, 409);
        const parsed = new URL(modelUrl);
        if (parsed.protocol !== "https:") return reply({ error: "安全なHTTPSモデルURLではありません。" }, 502);
        const downloaded = await fetch(parsed.toString());
        if (!downloaded.ok) return reply({ error: "3Dモデル取得に失敗しました。" }, 502);
        const headers = new Headers(downloaded.headers);
        headers.set("content-type", "model/gltf-binary");
        headers.set("content-disposition", 'attachment; filename="avatar-' + modelMatch[1].slice(0, 8) + '.glb"');
        headers.set("cache-control", "private, no-store");
        headers.delete("content-length");
        headers.delete("content-encoding");
        return new Response(downloaded.body, { headers });
      }
      return reply({ error: "API endpointが見つかりません。" }, 404);
    } catch (error) {
      return reply({ error: error.message || "Unknown error" }, Number.isInteger(error.status) ? error.status : 502);
    }
  }
};
