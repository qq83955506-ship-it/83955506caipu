// 菜谱云端接口：公开读取，密码保护写入。
// 绑定到 Cloudflare KV：环境变量 RECIPES_KV（KV 命名空间）
// 写入密码：环境变量 WRITE_PASSWORD（Secret，前端不会拿到）

const KV_KEY = "nans-kitchen-recipes-v1";
const MAX_SIZE = 5 * 1024 * 1024; // 5MB，远小于 KV 单值上限

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function kv(env) {
  if (!env.RECIPES_KV) {
    throw new Error("服务器未绑定 RECIPES_KV，请在 Cloudflare Pages 设置中添加 KV 命名空间绑定");
  }
  return env.RECIPES_KV;
}

// GET /api/recipes —— 任何人都可以读取，无需密码
export async function onRequestGet({ env }) {
  try {
    const raw = await kv(env).get(KV_KEY);
    if (raw === null) {
      // 尚未初始化：前端会展示自带的示例菜谱
      return json({ ok: true, initialized: false, recipes: [] });
    }
    let recipes;
    try {
      recipes = JSON.parse(raw);
    } catch (e) {
      recipes = [];
    }
    return json({
      ok: true,
      initialized: true,
      recipes: Array.isArray(recipes) ? recipes : []
    });
  } catch (e) {
    return json({ ok: false, error: e.message || "读取云端菜谱失败" }, 500);
  }
}

// POST /api/recipes —— 整份菜谱写回 KV，必须带正确密码
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ ok: false, error: "请求格式错误" }, 400);
  }

  if (!env.WRITE_PASSWORD || body.password !== env.WRITE_PASSWORD) {
    return json({ ok: false, error: "密码不正确" }, 401);
  }
  if (!Array.isArray(body.recipes)) {
    return json({ ok: false, error: "菜谱数据格式错误" }, 400);
  }
  if (body.recipes.length > 1000) {
    return json({ ok: false, error: "菜谱数量超出限制" }, 413);
  }

  const payload = JSON.stringify(body.recipes);
  if (payload.length > MAX_SIZE) {
    return json({ ok: false, error: "菜谱数据过大，请压缩后再保存" }, 413);
  }

  try {
    await kv(env).put(KV_KEY, payload);
    return json({ ok: true, initialized: true, recipes: body.recipes });
  } catch (e) {
    return json({ ok: false, error: e.message || "写入云端菜谱失败" }, 500);
  }
}
