# 楠神的厨房（Cloudflare Pages + KV 版）

无图片、无账号、无登录的私人菜谱网站。所有人都可以浏览菜谱；只有知道管理密码的人才能添加、编辑、删除，数据保存在 Cloudflare KV，换设备、换浏览器都能读取。

## 功能

- 菜谱列表、分类筛选、关键词搜索、排序
- 菜谱详情：备料、调料、步骤、个人心得
- 食材清单勾选、人份换算、烹饪模式（逐步显示）
- 菜谱快速填写：整段粘贴后自动识别备料、调料、做法、小贴士
- 收藏菜谱（收藏保存在当前浏览器，属于个人书签，不写入云端）
- **云端保存**：菜谱通过 `/api/recipes` 存入 Cloudflare KV
- **密码保护**：添加 / 编辑 / 删除需输入管理密码，无账号、无登录；密码只在服务端校验，刷新页面后失效
- 页脚个人主页链接：https://83955506.xyz

## 文件结构

```
index.html              页面结构（已插入网站图标引用）
style.css               页面样式
app.js                  前端交互、云端读写、密码弹窗
favicon.png              网站图标（用户提供的图片，浏览器标签页）
favicon.ico              图标备用格式（兼容性）
apple-touch-icon.png    iOS 添加到主屏幕时的图标
functions/api/recipes.js  菜谱读写接口（GET 公开 / POST 需密码）
functions/api/auth.js     密码校验接口（无登录态）
wrangler.toml.example    wrangler 配置模板（需复制并填 KV ID）
.dev.vars.example        本地开发密码模板（需复制并修改）
```

## 部署到 Cloudflare Pages

### 方式一：Dashboard（推荐）

1. 把本目录上传到 GitHub 仓库。
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择仓库。
3. Framework preset 选 `None`；Build command 留空；Build output directory 填 `/`（或当前界面要求的 `.`）。
4. 创建 KV 命名空间：
   - **Workers & Pages** → **KV** → **Create namespace**，名称例如 `nans-kitchen-recipes`。
   - 记下生成的 **Namespace ID**。
5. 回到 Pages 项目 → **Settings** → **Functions** → **KV namespace bindings**：
   - Variable name 填 `RECIPES_KV`
   - KV namespace 选择刚创建的命名空间
6. Pages 项目 → **Settings** → **Environment variables** → **Add variable**：
   - Variable name 填 `WRITE_PASSWORD`
   - Value 填你自己的管理密码
   - 类型选 **Secret**
   - Production 和 Preview 都需要的话，分别添加
7. 保存并重新部署。以后修改 Secret 需要在 Settings 里改完再触发一次部署。

### 方式二：Wrangler CLI

```bash
# 创建 KV 命名空间（记下输出里的 id / preview_id）
npx wrangler kv namespace create RECIPES_KV
npx wrangler kv namespace create RECIPES_KV --preview

# 复制配置模板并填入 ID
cp wrangler.toml.example wrangler.toml
# 编辑 wrangler.toml，把两个 ID 换成上面的输出

# 设置管理密码（按提示输入，不会显示在屏幕上）
npx wrangler pages secret put WRITE_PASSWORD --project-name=nans-kitchen

# 部署
npx wrangler pages deploy . --project-name=nans-kitchen
```

本地预览：

```bash
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars，设置 WRITE_PASSWORD
npx wrangler pages dev .
```

浏览器打开终端显示的地址（通常是 `http://localhost:8788`）。`.dev.vars` 和 `wrangler.toml` 不要提交到仓库。

## 使用说明

- **所有人**：打开网站即可浏览、搜索、收藏、进入烹饪模式，不需要密码。
- **管理者**：点击右上角「添加菜谱」，或在菜谱详情里点「编辑菜谱 / 删除菜谱」，会弹出密码框。输入正确密码后，本次页面会话内可以继续管理；刷新页面后需要重新输入。
- 第一次打开时云端还没有数据，页面会展示 3 道示例菜谱。你第一次新增 / 编辑 / 删除时，会把当前看到的全部菜谱一次性写入 KV。之后完全以 KV 里的数据为准；即使把菜谱删空，也不会再冒出示例菜谱。
- 收藏是「我的书签」，只存在当前浏览器，不会同步到其他设备，也不需要密码。
- 如果直接用 `file://` 双击打开 `index.html`，浏览器无法调用 `/api/recipes`，页面会退化为本地模式（只显示本机缓存或示例菜谱），管理功能不可用。请在 Cloudflare Pages 或 `wrangler pages dev` 下使用。

## 菜谱快速填写

打开「添加菜谱」，在顶部「菜谱快速填写」区域粘贴整段内容，点击「一键解析填入」。支持：

- `菜名：……`
- `一、备料 / 二、调料 / 三、做法`
- 食材行以 `•` 开头，项目之间用顿号或中文逗号分隔
- 做法使用 `1. 处理食材：`，子步骤使用 `◦` 或 `•`
- `小贴士` / `备注` 会填入个人心得

解析后仍可手动检查、修改各字段再保存。若粘贴内容没有菜名，请手动补充。

## 安全与限制

- 密码只在服务端环境变量 `WRITE_PASSWORD` 中校验，前端代码里没有密码，也不写入 localStorage。
- 没有注册、登录、用户系统；只有「浏览」和「知道密码即可管理」两种状态。
- Cloudflare KV 是最终一致性存储，极端情况下刚保存后立刻刷新可能看到旧数据，稍等几秒即可。
- 整份菜谱存在 KV 的单个 key 里，写入是「最后提交者生效」，适合个人使用，不适合多人同时编辑。
