# Geasy简单画布 · 网页端

在线地址：<https://gaochangsheng0828.github.io/geasy-canvas-web/>

这是一个独立的「无限画布生图」网页：不再依赖 DSH 插件运行时，也不再依赖 DSH 的本地 Host。
画布界面、节点、连线、裁图、标注、宫格切分、白板、素材库、导出/导入这些功能都在浏览器内完成。
没有网络时仍可打开、编辑、裁切、导出、保存；生图和读取模型列表需要联网。

> 当前版本：`1.12.0-web.19`。它写在 `version.js`、`version.json`、`sw.js` 三处，发版时要一起改。
> 本目录是独立实现，没有改动上级目录的 `Geasy-canvas` 插件。

首次打开会自动弹出带标注的「使用说明」图（`guide.webp`，源文件 `guide.png`）；关掉后可在左上角齿轮 →「使用说明」里再看。画布支持 Mac 触控板双指左右滑动平移；更新后不再自动往画布插入更新文本。

## 发布给其他人用（GitHub Pages）

整个 `Geasy-canvas-web` 文件夹就是站点根目录，不需要构建。用一个 GitHub 仓库把它发布成 GitHub Pages：

1. GitHub 新建一个空仓库（不要勾 README / .gitignore），例如 `geasy-canvas-web`。免费账号的 Pages 需要公开仓库；仓库里只有程序，**不要放 API Key、画板或图片**。
2. 把 `version.json` 的 `page` 改成你自己的仓库地址（可选，只影响更新提示条上的「去下载」链接）。
3. 在本文件夹打开 PowerShell：

   ```powershell
   git init
   git add .
   git commit -m "Geasy简单画布 网页端 1.12.0-web.19"
   git branch -M main
   git remote add origin https://github.com/<你的账号>/geasy-canvas-web.git
   git push -u origin main
   ```

4. 打开仓库 → Settings → Pages → Build and deployment → Source 选 **Deploy from a branch** → Branch 选 **main / (root)** → Save。等 1–2 分钟，网址是 `https://<你的账号>.github.io/geasy-canvas-web/`（Settings → Pages 会显示）。
5. 把网址发给别人。对方打开就能用：第一次选图片保存目录或跳过，再到齿轮「设置」里填**自己的** API Key。每人数据、Key 只存在各自浏览器里，不需要登录，托管方看不到。
6. 以后更新：改文件 → 同时改 `version.js`、`version.json`、`sw.js` 的版本号 → `git add . && git commit -m "..." && git push`。Pages 自动更新；用户下次联网打开时页面会看到 `version.json` 并弹出「更新并刷新」。

如果不想单独建仓库、而是把 `Geasy-canvas-web` 放进已有仓库的子目录：不能用「Deploy from a branch」的 root（站点会从整个仓库根开始，相对路径会坏），要在仓库根加 GitHub Actions 的 Pages 工作流（`actions/configure-pages` → `actions/upload-pages-artifact`，`path: Geasy-canvas-web` → `actions/deploy-pages`）。推荐直接单独开仓库，最省事。

## 国内免费固定入口（EdgeOne Pages 匿名分享）

固定入口：<https://mcp.edgeone.site/share/m6lfcY2a7MxHhavQAD6Rd>

这是 EdgeOne Pages 的匿名单文件 HTML 分享页，免登录、免备案。它的 CSS、JS、图标都内联在同一个 HTML 里，没有 Service Worker（不提供离线缓存、安装和自动刷新），画布数据和 API Key 仍只保存在各自浏览器的 IndexedDB。

匿名分享每次发布都会生成新的底层 URL；上面这个固定入口自带更新检查：打开和每小时从 `version.json`（GitHub Pages、jsDelivr、GitHub raw 三个源依次尝试）读最新版本，发现比当前大就显示「有新版本，是否更新？」并只给「更新」和「不更新」两个按钮。入口不变，但底层 URL 仍会随版本变化。

发新版的流程：

1. 先按正常流程同时改 `version.js`、`version.json`、`sw.js` 的版本号。
2. 在 `Geasy-canvas-web` 里执行 `npm install` 和 `npm run build:share`，输出 `%TEMP%\geasy-canvas-single-share.html`（内联、esbuild 压缩、带更新检查）。
3. 把该文件作为 `value` POST 到 `https://mcp.edgeone.site/kv/set`（带 `X-Installation-ID`，无需 token，正文约需控制在 400KB 内），响应里的 `url` 是新分享页。
4. 把新 `url` 写入 `version.json` 的 `share` 字段并 push。旧固定入口下次打开会提示新版本，点「更新」进入新页。没升版本号不会提示。

这个匿名接口没有公布有效期/SLA；需要正式保证时用备案域名 + 正式 EdgeOne/CloudBase。

## 本地打开

```powershell
cd E:\dsh\交付物\无限画布插件\Geasy-canvas-web
node serve.mjs 4173
# http://127.0.0.1:4173/
```

任何静态文件服务器都可以；`serve.mjs` 只是开发预览，无第三方依赖。
必须通过 `http://localhost` / `127.0.0.1` 或 HTTPS 打开才能使用 Service Worker、目录选择等能力。
直接双击 `index.html`（`file://`）不会注册 Service Worker，也不是推荐用法。

## 第一次打开：图片保存目录

首次打开只显示两个小按钮：**「选择图片保存目录」** 和「跳过」。

- 点「选择图片保存目录」调用浏览器的 File System Access API（Chrome / Edge）；目录句柄存在 IndexedDB，下次打开仍记得。选中的目录名会显示在设置按钮上。
- 「跳过」后可以随时在画布右上角齿轮 →「设置」→「图片保存目录」→「选择目录」再选。设置面板只保留：接口地址、API Key、图片保存目录。
- 选定目录后，新生成、上传、裁切、标注、宫格切分、白板导出的图片会自动另存一份进去；「下载」「批量保存」直接写入该目录。文件名使用内容哈希，同图不重复。取消/更换目录不会删掉已写出的文件。
- 浏览器不支持目录选择（Firefox / Safari）时画布照常可用，下载改用浏览器默认下载目录。

## 数据在哪里

- **画板、图片素材、设置、API Key、模型缓存、任务**：浏览器 IndexedDB，数据库名 `geasy-canvas-web`（`kv` / `assets` / `jobs` 三个仓库）。
- **图片**：存在 IndexedDB 的 Blob 里，界面使用对象 URL 显示；选中目录后另存一份到磁盘。
- **不写进 GitHub 仓库**：密钥、画板、图片都不会上传到托管服务器。
- 清除这个网站的浏览器数据会清掉画布和图片。重要作品请用画布顶栏的「导出」保存带图 JSON；「导入」可以恢复。
  旧 DSH 插件（v1.11.x）的带图导出 JSON 可以直接「导入」到这个网页端。
  DSH 的 `state.json` 不含图片，单靠它不能迁移，需要先在旧插件里「导出」。

设置里的 API Key 是输入后写到 IndexedDB 的 `secret` 项，只在直接请求用户配置的生图接口时作为
`Authorization: Bearer ...` 发送；不经过任何第三方代理，也不会写进导出文件。

## 离线 / PWA

第一次在 HTTPS（或 localhost）打开后，`sw.js` 会把页面、脚本、样式、图标和本地 React 运行时缓存到
Cache Storage；之后：

- 断网刷新：显示缓存中的画布；已有的画板、图片、裁图、标注、白板、素材库、导出/导入和目录保存都可使用；
- 生图与模型列表：需要联网到用户配置的 API（页面脚本不代理这些请求），离线时会在设置里显示缓存模型或内置列表；
- 浏览器可以把页面「安装」成应用（manifest `display: standalone`，192/512 图标）。

生成任务不再有 DSH Host 的持久后台：任务在页面里 `fetch`，**关闭或刷新页面会中断**；重新打开时会把
上次未完成的 job 标为失败，节点不会一直转圈。这是网页端和 DSH Host 版的主要行为差别。

## 生图

- 设置里只有接口地址、API Key、图片保存目录；模型不在设置里选，每个图片节点都有模型下拉。
  默认是 `https://sub-proxy-us.65535.space` 的 `gpt-image-2.5-flare`。模型列表从配置的 API 自动读取：
  `*.65535.space` 先读带价格的 console 目录，其余地址读 `/v1/models`；自定义模型名会保留。
- 文生图走 `POST {baseUrl}/v1/images/generations`（JSON）；有参考图时走
  `POST {baseUrl}/v1/images/edits`（multipart，字段名 `image` / `image[]`）。请求字段与 DSH 插件一致。
- 已做的检查：2026-12-28 对 `sub-proxy-us.65535.space` 和 `api.65536.space` 的
  `OPTIONS /v1/models` 匿名预检都返回 `Access-Control-Allow-Origin: *`，并允许
  `Authorization` / `Content-Type`，所以浏览器直连的 CORS 预检这一关通过。
- **没有**用任何真实 API Key、也没有调用 65535 的真实生图接口。生成链路只在无头 Chrome 里用假 Key +
  本地 mock 上游验证过（包括 JSON 文生图、multipart 图生图）。真实生图响应头、长请求（最长 600 秒）
  及真实图片落盘需要用户明确授权后再试。
- 没有 API Key 时不会发任何生图请求；设置只会显示「未配置 API Key」。

## 白板

- **无限白板**：画布没有边界，可中键/右键拖动平移（或触控板双指）、滚轮缩放（0.05×–16×），可以在原来 420×300 之外任意位置继续画；缩放后重绘，不糊。
- **文字**：白板工具栏的「文字」按钮，在画布任意位置点击后输入文字（回车确认，Esc 取消）；在「框选」模式下双击已有文字可改字。
- **框选**：工具栏最左的箭头按钮进入框选模式。单击已画图形/文字即选中；从空白处拖出矩形可框选所有碰到的图形和文字。
- **选中后**：拖动选中项可移动（支持多选整组移动）；右下角圆形手柄拖动＝按比例放大/缩小；上方圆手柄＝旋转。对笔迹、各种形状和文字都生效。
- 撤销（按钮或选中白板后 Ctrl+Z）按最近添加的一项往回退。导出 PNG 是当前视口；白底。

## 视频节点

添加节点菜单新增「视频」节点（节点 kind = `video`），支持文生视频和图生视频：

- 控件与图片节点同排：模型（含价格）、比例（自动 / 16:9 / 9:16 / 1:1 / 4:3 / 3:4 / 3:2 / 2:3）、分辨率、时长（按模型范围）、提示词、生成按钮。
- 模型与价格全部来自 65535 的「任务专用分组」目录：`seedance-2.0-fast-native`、`seedance-2.0-mini-native`、`seedance-2.0-native`、`seedance-2-5-flash-native`、`seedance-2.5-native`、`grok-imagine-video`（当前目录价如 `$0.0165+` 起，直接显示在模型下拉里）。分辨率列表由该模型 `size_prices` 的键解析（480p / 720p / 1080p / 4K）；时长从目录描述（5–15 秒、5–30 秒）解析，grok 用文档的 1–15 秒。
- 文生视频：`POST https://task-api-1-cn.65535.space/v1/tasks` -> `{kind:'video', model, operation:'generate', input:{prompt, seconds, aspect_ratio, resolution}}`，每 2 秒 GET `/v1/tasks/{id}`，完成后下载 `video_url` 存入 IndexedDB 并显示 `<video controls>`。
- 图生视频：把图片节点连到视频节点。连入 1 张 → `input_mode:'first_frame'` + `input_reference.image_url`（同时传兼容的 image_url）；连入多张 → `input_mode:'reference'` + `reference_image_urls`。图片用 data URI 发送。
- 提交带唯一 `Idempotency-Key`，失败/超时（15 分钟）会变成节点错误提示。生成在页面内进行，刷新/关闭页面会中断（和图片任务一样）。

## 其他本轮改动

- 所有节点的引脚（左右两侧圆点）从顶部 32px 移到节点垂直中部（50%），连线条的端点也按节点实测高度取中心。
- 图片标注的文字可缩放、旋转：选中文字后有右下角缩放圆点与顶部旋转圆点，文字仍可拖动；旋转/缩放后的文字也会正确烘焙进导出的新图片。
- 设置面板保留接口地址、API Key、模型生成质量（1K/2K/4K，默认 2K）、图片保存目录的「选择目录」按钮。首次欢迎页只保留「选择图片保存目录」「跳过」两枚小按钮，以及出错时的提示。
- 编组选中后在组头显示颜色圆点，可改编组边框和底色；`group.color` 随画板保存/导出/导入。
- 图片放大预览去掉被遮住的右下角加减按钮，右侧改为纵向缩放滑块（向上放大、向下缩小）；滚轮缩放、拖动平移、双击复位保留。
- 新建图片/视频节点记忆上次选择的模型（localStorage `geasy-canvas-last-models`）；新图片节点默认比例为「自动」；选择 `gemini-nano-banana-3` 时默认 4K、思考强度「高」、背景「不透明」，新节点也沿用这组默认值。
- 已生成图片节点默认折叠提示词/模型/参数；卡片左下角小按钮展开/收起。
- 图片预览改为可拖动、无遮罩的独立浮动窗口：每点一次放大镜图标新开一个预览面板，可同时开多个；每个面板四条边与四个角都可拖拽缩放，内部图片随窗口自适应，右上角有最大化/还原按钮，图片右键菜单有「复制图片」。打开两个预览窗口后，点击「双栏对比」可让两窗左右等宽、等高铺满整个屏幕。
- 素材节点底部去掉预览按钮；素材库底部加文件夹图标按钮（打开图片所在的本地文件夹）；标注的画笔/箭头/方块/文字选中后可用鼠标滚轮或粗细滑块改大小；标注中 Ctrl+Z 撤回上一笔。
- 左上角画布名改为「Geasy简单画布」。
- 左上角「Geasy简单画布」后面是实心金色、带金属描边的「VIP」文字（苹方字体，高度与左侧标题一致、宽度自适应）。未解锁时点击弹出金色边框密码框（1px 金边）；输入正确密码并点金色实体、圆角有厚度的镂空「确定」按钮后，弹窗关闭、浏览器记住解锁状态，并弹出金色文字「恭喜解锁尊贵的VIP。」（3.2 秒）。未解锁时在图片节点选中 `seedream-5.5` 或点击生成都会提示「请充值 VIP」，Host 也会拒绝对应生成请求。解锁后再次点击 VIP 会弹出金边下拉框：第一行「Seedream 5.5模型」+已解锁金锁，第二行「Minimax H3」+锁定金锁；两行均为与 VIP 相同的金色字体。其他模型不受影响。左上角标题不再点击生成桌面快捷方式，相关 LNK 代码已移除。
- 默认「画布 1」的自动保存会写入所选图片保存目录的 `Geasy简单画布-自动保存.json`；未设置或未授权保存目录时，顶栏显示红色「未保存」。
- 新图片节点默认使用设置里的「模型生成质量」，可在节点上单独调整。
- 顶部标签栏末尾新增「+」新建画布，标签列出各画布并可点击切换；每个画布有独立文档，新建画布初始为空。每个标签带「×」关闭按钮，单击标签并拖拽可调整排列顺序；关闭当前标签会切到相邻标签，关闭最后一个标签会新建一个空白画布。
- 顶栏新增「保存」按钮：新建画布未保存时首次点击会弹出系统的另存为对话框，选择地址并保存后得到独立的 JSON 画布文件；之后修改会自动写回该文件。文件句柄随标签保存在 IndexedDB，刷新后可继续自动保存。
- 框选多个节点后，右键单击任一已选节点上的任意位置（图片、卡片底部、文字输入区等）都会弹出带「打组」的画布菜单；未多选时右键图片仍保留原图片菜单。
- 双击画布标签上的名称可直接重命名（Enter/失焦保存、Esc 取消），新名称随画布列表持久化。
- 素材库中双击图片打开的预览浮窗已置于素材库面板上方，可正常操作预览窗口。
- 分组框右边居中新增连接引脚；拖出引线可接到图片/视频/白板节点上，或在空白处新建节点。会把组内最多 10 张图片和 1 个视频批量连接到目标作为参考（超出时提示上限）。
- 聚合网关鉴权已内置于网页，模型下拉始终自动包含 `seedream-5.5 · 聚合网关 · $50/张`；固定使用 `http://127.0.0.1:8787`，只有图片节点模型为 `seedream-5.5` 时走该网关，设置里不再有单独的网关 Key 输入框；该模型另受 VIP 密码解锁限制（见上条），其他模型和原 API 设置完全不变（聚合网关侧参考图 `/v1/images/edits` 仍未实现）。注意：内置密钥在前端代码中可被提取，仓库公开前需确认是否接受。
- 模型下拉对缺失价格的模型不再留空：已知模型显示参考价，未知模型显示「价格由接口方计费/以平台为准」；下拉宽度放宽以尽量显示完整价格。视频模型价格改为按 65535 的 token 价/秒价显示（Seedance 为 `¥/秒起`，Grok 为 `$/秒起`）。
- 视频节点新增 Seedance 模式选择：文生视频、首帧生视频、首尾帧、多参生成；按模式校验连线素材，生成按钮直接显示当前模型/模式/比例/分辨率/时长（多参含参考视频时长）的预计价格。首帧/首尾帧强制自动比例；多参最多 1 个参考视频。
- 文本输入区内的鼠标滚轮改为滚动文字，不再缩放画布；空白棋盘滚轮或按住中键滚轮仍缩放视图，右键/中键拖动平移保持不变。
- 首次打开的使用说明图（`guide.png` / `guide.webp`）已更新为当前功能（移除桌面快捷方式说明，加入 VIP 解锁与模型状态说明）。

## 更新（GitHub Pages）

网页文件本身是纯静态的，可以直接把**本文件夹的内容**作为 GitHub Pages 站点根目录部署。
本站不含上传脚本，也不会主动 push；部署由用户自行操作。

- 有更新时，浏览器只会展示已经缓存/新获取的文件。GitHub Pages 本身不会给访客发通知
  （GitHub 的 watch/notification 只属于 GitHub 账户，不是网页通知）。
- 网页自己在联网时检测：`version.json`（`host.js` 的 `/update-check`）给出最新版本和更新说明；
  每次页面加载/点击顶栏版本号会查一次，联网时还会让 Service Worker 检查 `sw.js`。
- 新的 `sw.js` 安装完成后会在页面底部显示「Geasy简单画布 有新版本，更新不会清掉本地画布」和
  「更新并刷新」按钮。点击后新 Service Worker 接管并刷新页面；**不会**在用户编辑时自动刷新。
- 要发新版：同时改 `version.js`（页面显示的当前版本）、`version.json`（最新版本和 `notes`；`page` 可指向
  实际 release 地址）、`sw.js` 顶部的 `VERSION`（缓存名，确保旧缓存被清）。三处版本号当前都是
  `1.12.0-web.19`。改了静态文件而不升 `VERSION` 的话，已安装的旧 Service Worker 会继续拿旧缓存。

## 目录

| 文件 | 作用 |
|---|---|
| `index.html` | 页面外壳：首次目录引导、更新 toast、加载顺序 |
| `theme.css` | 深浅两套主题变量、全局样式、欢迎卡片和更新 toast |
| `app.js` | 启动：用 DSH ModuleLoader 兼容壳挂载原有 `CanvasPanel`；目录引导；Service Worker 更新提示 |
| `client.js` | 原插件的画布前端（现为网页端副本），接上了浏览器 Host 和本地目录保存 |
| `host.js` | 浏览器内的「Host」：把原来的 `/image-canvas/*` 路由改成 IndexedDB + 直连上游 |
| `db.js` | IndexedDB：`kv` / `assets` / `jobs` 的读写 |
| `files.js` | File System Access 目录句柄、权限、保存/自动镜像/批量写入 |
| `sw.js` | PWA 缓存和 `SKIP_WAITING` 更新消息 |
| `version.js` / `version.json` / `sw.js` | 三处版本号（同步修改） |
| `manifest.webmanifest`、`icons/` | PWA 清单和图标 |
| `vendor/` | React 18.3.1 的 UMD 生产版（本地可离线）和许可证 |
| `serve.mjs`、`package.json` | 本地预览脚本，无第三方依赖 |

## 已做的验证（2026-12-28，无头 Chrome）

- 首次打开：欢迎卡片可见；点击选目录（用 OPFS 目录模拟）、写入 IndexedDB、刷新后仍记得目录；跳过也可。
- 断网刷新仍可打开（Service Worker 16 个预缓存文件）；断网时上传图片、裁切（生成新素材 + 历史）、
  标注成新节点并连线、打开宫格切分、导出带图 JSON、清空后离线导入，全都成功。
- 自动镜像：上传、标注、生成的新图片都出现在所选目录；「下载」按钮会把已删除的镜像文件重新写入目录。
- 用假 Key + mock 上游验证了真实生成链路：设置保存→模型列表（mock）→节点生成→轮询 job→素材入库；
  JSON `/v1/images/generations` 与 multipart `/v1/images/edits`（field `image`）字段都正确。
- 白板 v2：文字输入 → 选中 → 拖动 → 缩放 → 旋转全部生效；矩形笔迹同样可拖/缩/转；框选能选中；右键平移后在原 420×300 之外继续画（坐标 >420/300）成功。
- 标注文字：缩放和旋转手柄能改外框/变换矩阵，Done 后生成新图。
- 视频节点：模型下拉显示 6 个 65535 视频模型及价格，分辨率/比例/时长随模型变化。用 mock task API 走完 提交→轮询→下载→入库，并验证了图生视频 first_frame 的 data URI。
- 模拟发布新版：更新 `sw.js` / `version.js` / `version.json` 后，等待中的新 Service Worker 弹出更新 toast，
  点「更新并刷新」后加载新版本、旧缓存 `geasy-canvas-web-1.12.0-web.2` 被清理，画板节点仍在。

**未做**：真实 65535 生图/生视频（需授权）、真实 GitHub Pages 部署/推送、Firefox / Safari 真机验证。
