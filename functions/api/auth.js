// POST /api/auth —— 仅校验管理密码，不产生登录态、不返回令牌。
// 校验成功后由前端在本次页面会话内记住密码，刷新即失效。

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ ok: false, error: "请求格式错误" }, 400);
  }

  if (!env.WRITE_PASSWORD || typeof body.password !== "string" || body.password !== env.WRITE_PASSWORD) {
    return json({ ok: false, error: "密码不正确" }, 401);
  }
  return json({ ok: true });
}
