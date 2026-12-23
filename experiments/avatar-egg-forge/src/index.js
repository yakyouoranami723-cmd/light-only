const TRIPO_BASE = "https://openapi.tripo3d.ai/v3";
const TRIPO_MODEL = "v3.5-20261108";
const MAX_DESCRIPTION_CHARS = 3000;
const MAX_PROMPT_CHARS = 1024;
const MAX_NEGATIVE_CHARS = 255;

const SYSTEM_PROMPT = `You are a meticulous 3D character art director. Convert the user's Japanese character description into one precise English prompt for a text-to-3D model generator.
Return ONLY valid JSON with exactly two string properties: prompt and negative_prompt.
Rules:
- Preserve every explicit design constraint: creature/species, number of legs/arms, body plan, locomotion, silhouette, proportions, tail/wings/horns/antennae, colors, materials, and signature details.
- Do not change a four-legged creature into a biped, do not add humanoid anatomy unless explicitly requested, and do not omit unusual anatomy.
- Do not invent clothing, armor, accessories, symbols, or extra appendages. Where details are unspecified, keep them simple and subordinate to the stated concept.
- Describe ONE original character, full body visible, centered, with a clear readable silhouette, in a neutral three-quarter view suitable for a 3D avatar. Include connected coherent anatomy and complete geometry.
- Use a polished stylized 3D character / mascot asset appearance, not a photo, not a scene, and not a character sheet.
- No background props, platform, text, logo, watermark, or multiple characters.
- Keep prompt concise and under 950 characters. Use concrete visual language, not vague praise.
- The negative_prompt must be short and focus on common generation failures without contradicting the requested anatomy.`;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isTaskId(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value);
}

function extractModelText(result) {
  if (typeof result === "string") return result;
  if (typeof result?.response === "string") return result.response;
  if (typeof result?.result === "string") return result.result;
  if (Array.isArray(result?.choices) && typeof result.choices[0]?.message?.content === "string") {
    return result.choices[0].message.content;
  }
  return "";
}

function parseJsonObject(raw) {
  const trimmed = raw.trim().replace(/^```(?:json)?\\s*/i, "").replace(/\\s*```$/, "");
  try { return JSON.parse(trimmed); } catch { /* try extracting the first JSON object */ }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
  throw new Error("AI planner did not return valid JSON");
}

function fallbackPrompt(description) {
  const prefix = "Create one original full-body 3D character. Preserve the exact design details: ";
  const suffix = ". Keep unspecified details simple. Center the complete character in a neutral three-quarter view with a clear silhouette, coherent connected geometry, polished stylized mascot-asset finish, and no scene, props, text, logo, or watermark.";
  const prompt = `${prefix}${description}${suffix}`;
  if (prompt.length > MAX_PROMPT_CHARS) {
    return {
      prompt: "",
      negative_prompt: "multiple characters, cropped body, extra limbs, missing limbs, detached parts, text, logo, watermark, background scene, props",
      error: "Gemma 4未接続の基本変換では説明文が長すぎます。AI設計補助を有効にするか、説明を短くしてください。",
    };
  }
  return {
    prompt,
    negative_prompt: "multiple characters, cropped body, extra limbs, missing limbs, detached parts, text, logo, watermark, background scene, props",
  };
}

async function planPrompt(description, env) {
  if (typeof description !== "string" || description.trim().length < 8) {
    return json({ error: "キャラクターの説明を8文字以上入力してください。" }, 400);
  }
  if (description.length > MAX_DESCRIPTION_CHARS) {
    return json({ error: `説明は${MAX_DESCRIPTION_CHARS}文字以内にしてください。` }, 400);
  }
  if (!env.AI || typeof env.AI.run !== "function") {
    const fallback = fallbackPrompt(description);
    if (fallback.error) return json({ error: fallback.error }, 400);
    return json({ ...fallback, planner: "fallback", note: "Gemma 4のAI設計補助が未接続のため、入力文を保った基本プロンプトを使用しています。" });
  }
  try {
    const result = await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Create the 3D prompt from this description. Keep all explicit constraints exactly.\\n\\n${description}` },
      ],
      temperature: 0.15,
      max_tokens: 700,
    });
    const parsed = parseJsonObject(extractModelText(result));
    const prompt = typeof parsed.prompt === "string" ? parsed.prompt.trim() : "";
    const negative = typeof parsed.negative_prompt === "string" ? parsed.negative_prompt.trim() : "";
    if (prompt.length < 40 || prompt.length > MAX_PROMPT_CHARS) throw new Error("AI planner prompt length was outside the accepted range");
    return json({
      prompt,
      negative_prompt: negative.slice(0, MAX_NEGATIVE_CHARS),
      planner: "gemma-4-26b-a4b-it",
      note: "Gemma 4が入力の形状・四肢数・色・特徴を保つ方針で3D生成用プロンプトに整理しました。生成結果は必ずプレビューで確認してください。",
    });
  } catch (error) {
    const fallback = fallbackPrompt(description);
    if (fallback.error) return json({ error: fallback.error }, 400);
    return json({ ...fallback, planner: "fallback", note: `AI設計補助に失敗したため基本プロンプトに切り替えました（${error instanceof Error ? error.message : "unknown error"}）。` });
  }
}

async function tripoFetch(path, env, init = {}) {
  const key = env.TRIPO_API_KEY;
  if (!key) throw new Error("サーバーにTRIPO_API_KEYが設定されていません。");
  const response = await fetch(`${TRIPO_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, ...(init.body ? { "content-type": "application/json" } : {}), ...(init.headers || {}) },
  });
  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; } catch { payload = { message: raw.slice(0, 500) }; }
  if (!response.ok || (typeof payload.code === "number" && payload.code !== 0)) {
    const message = payload?.message || payload?.suggestion || `Tripo API error (${response.status})`;
    const error = new Error(message);
    error.status = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw error;
  }
  return payload?.data ?? payload;
}

async function requireAppAccess(request, env) {
  if (!env.APP_PASSWORD) return json({ error: "APP_PASSWORDがWorker Secretに設定されていません。READMEの初期設定を確認してください。" }, 503);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "許可されていない接続元です。" }, 403);
  const supplied = request.headers.get("x-app-password") || "";
  if (!constantTimeEqual(supplied, env.APP_PASSWORD)) return json({ error: "パスワードが違います。" }, 401);
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Static assets binding is missing", { status: 500 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET, POST, OPTIONS" } });
    const accessError = await requireAppAccess(request, env);
    if (accessError) return accessError;
    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, planner: Boolean(env.AI), tripoConfigured: Boolean(env.TRIPO_API_KEY), model: TRIPO_MODEL });
      }
      if (url.pathname === "/api/plan" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return json({ error: "JSON形式のリクエストが必要です。" }, 400); }
        return await planPrompt(body.description, env);
      }
      if (url.pathname === "/api/generate" && request.method === "POST") {
        if (!env.TRIPO_API_KEY) return json({ error: "TRIPO_API_KEYがWorker Secretに設定されていません。" }, 503);
        let body;
        try { body = await request.json(); } catch { return json({ error: "JSON形式のリクエストが必要です。" }, 400); }
        const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
        const negativePrompt = typeof body.negative_prompt === "string" ? body.negative_prompt.trim().slice(0, MAX_NEGATIVE_CHARS) : "";
        if (prompt.length < 40 || prompt.length > MAX_PROMPT_CHARS) return json({ error: `生成プロンプトは40〜${MAX_PROMPT_CHARS}文字にしてください。` }, 400);
        const payload = { model: TRIPO_MODEL, prompt, negative_prompt: negativePrompt || "multiple characters, cropped body, detached parts, text, logo, watermark, background scene, props", texture: true, pbr: true, texture_quality: "standard" };
        const result = await tripoFetch("/generation/text-to-model", env, { method: "POST", body: JSON.stringify(payload) });
        if (!result?.task_id) return json({ error: "Tripoからtask_idが返りませんでした。", detail: result }, 502);
        return json({ task_id: result.task_id, status: "queued", model: TRIPO_MODEL, estimated_cost_jpy: 2.8 });
      }
      const taskMatch = url.pathname.match(/^\\/api\\/tasks\\/([^/]+)$/);
      if (taskMatch && request.method === "GET") {
        const taskId = taskMatch[1];
        if (!isTaskId(taskId)) return json({ error: "task_idの形式が正しくありません。" }, 400);
        const task = await tripoFetch(`/tasks/${encodeURIComponent(taskId)}`, env);
        return json({ task_id: task.task_id, type: task.type, status: task.status, progress: Number.isFinite(task.progress) ? task.progress : 0, output: task.output || null, message: task.message || null });
      }
      const modelMatch = url.pathname.match(/^\\/api\\/model\\/([^/]+)$/);
      if (modelMatch && request.method === "GET") {
        const taskId = modelMatch[1];
        if (!isTaskId(taskId)) return json({ error: "task_idの形式が正しくありません。" }, 400);
        const task = await tripoFetch(`/tasks/${encodeURIComponent(taskId)}`, env);
        const modelUrl = task?.output?.model_url;
        if (task?.status !== "success" || typeof modelUrl !== "string") return json({ error: "モデルがまだ完成していません。" }, 409);
        const parsedUrl = new URL(modelUrl);
        if (parsedUrl.protocol !== "https:") return json({ error: "モデルURLが安全なHTTPSではありません。" }, 502);
        const modelResponse = await fetch(parsedUrl.toString());
        if (!modelResponse.ok) return json({ error: "3Dモデルの取得に失敗しました。" }, 502);
        const headers = new Headers(modelResponse.headers);
        headers.set("content-type", "model/gltf-binary");
        headers.set("content-disposition", `attachment; filename="avatar-${taskId.slice(0, 8)}.glb"`);
        headers.set("cache-control", "private, no-store");
        headers.delete("content-encoding"); headers.delete("content-length");
        return new Response(modelResponse.body, { status: 200, headers });
      }
      return json({ error: "API endpointが見つかりません。" }, 404);
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 502;
      return json({ error: error instanceof Error ? error.message : "予期しないエラーが発生しました。" }, status);
    }
  },
};

export { fallbackPrompt, planPrompt, constantTimeEqual };
