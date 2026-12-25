# LunaSol · 设计师AI工作台

设计师 AI 提示词模板网站：积分制解锁（10 元 = 100 积分，所有设计模板统一 20 积分），永久订阅 299 元解锁全站。

## 当前状态

- 首页 Hero 下方展示「适配生图 AI · 全模型通用」横向无限轮播条（展示 GPT / 即梦 AI / Gemini / Midjourney / Stable Diffusion / 通义万相 / 豆包 / 可图 Kolors / 腾讯混元 / FLUX / Ideogram / Recraft / Grok / Adobe Firefly / 文心一格 / 讯飞星火 / 智谱 CogView / 商汤秒画 / 美图 WHEE / 阶跃 Step-1X / 天工 AI / 无界 AI / HiDream / Imagen / Leonardo AI / Krea / Luma Photon / Playground / NightCafe / DeepAI / BlueWillow / Craiyon / 微软 Designer 共 33 个生图模型与工具，文案不设上限、强调所有生图模型通用），鼠标悬停暂停，支持减少动态效果偏好；模板详情页不再重复展示适配模型区块，统计项显示「全模型 适配 AI 工具」
- 极简响应式单页站，7 个设计分类（电商主图 / 商品详情页 / 海报设计 / 产品包装 / Logo 与品牌 / 社交媒体图 / 产品精修），模板由后台手动上传发布（当前仅保留电商主图 1 条示例模板，内容与封面图待 SolYoung 在后台替换）
- 前端：GitHub Pages 静态站点（`index.html` / `style.css` / `app.js` / `config.js`）
- 后端：Cloudflare Worker `lunasol-api`（`server/`）+ D1 数据库 `lunasol-db` + KV 命名空间 `lunasol-media`（模板封面图存储）
- 已上线地址：
  - 站点：https://lunasol.work （GitHub Pages 自定义域名，根目录 `CNAME`）
  - API：https://lunasol-api.solyoung.top
  - 发信：`LunaSol <lunasol@mail.lunasol.work>`（阿里云 DirectMail，域名 `mail.lunasol.work` 已验证）
- 已完成接入：
  1. 阿里云邮件推送（DirectMail）邮箱认证：验证码登录 + 密码登录（PBKDF2-SHA256 加盐哈希）；设置 / 重置密码必须先用邮箱验证码验证邮箱，忘记密码可自助重置；发码限频、10 分钟有效、单次使用、错误次数限制、密码尝试限流（15 分钟内邮箱 8 次 / IP 20 次）、30 天会话（线上已启用）
  2. 支付宝电脑/手机网站支付下单 + 异步回调 RSA2 验签，金额/应用校验，幂等到账：积分包发积分、299 元开通永久会员
  3. D1 持久化：users / sessions / email_codes / templates / categories / unlocks / favorites / orders；前端仅存会话 token
  4. 后台管理员鉴权（`ADMIN_EMAILS` 白名单）：模板增删改、注册用户查看、分类管理、订单查看
  5. 后台内容发布工作流：模板库 + 编辑器双栏、搜索筛选；模板支持标签（最多 10 个、每个 ≤12 字、常用标签快捷点选），前台分类页可按标签单选/多选（AND）筛选、关键词同时匹配标签，详情页与分享落地页展示标签入口；封面不再全站统一比例：按分类给出推荐（电商主图 / 产品包装 / Logo 与品牌 / 产品精修 1:1，商品详情页 / 海报设计 / 社交媒体图 3:4），后台可自选 1:1、3:4、4:3、4:5、5:4、2:3、3:2、9:16、16:9 或「原图比例（不裁切）」，前台卡片、详情与 SEO 落地页按模板各自比例展示；封面图支持点击/拖拽/Ctrl+V 粘贴截图上传（KV 图床 `GET /api/media/<key>`，JPG/PNG/WebP/GIF/AVIF，≤5MB，文件头校验 + 边缘长缓存），上传后自动识别原图尺寸与比例并提示匹配 / 裁切情况，也可粘贴外链；模板不再选择「适用工具」（全模型通用），参数建议提供快捷追加，提示词字数统计、草稿校验、新建模板草稿自动暂存、复制为新模板、发布并继续新建、前台预览；用户管理列出注册邮箱、注册时间、积分、会员、密码状态、解锁/收藏、有效会话与累计付费
- 待办：配置支付宝密钥后启用支付（见下方「上线密钥」）；模板真实内容待 SolYoung 提供后在后台替换

## 页面

首页 / 分类（分类筛选 + 标签筛选 + 排序 + 搜索）/ 模板详情（标签入口、锁定、扣积分解锁、一键复制、分享）/ 定价 / 登录（验证码 / 密码双模式 + 下方「立即注册」按钮，登录后回跳来源页；`#/register` 邮箱验证 + 设置密码注册；`#/reset-password` 忘记密码 / 验证邮箱设置密码）/ 个人中心（积分、已解锁、收藏、订单、账号安全设置密码）/ 后台（仅管理员）/ 协议页（用户协议 `#/terms`、隐私政策 `#/privacy`、退款说明 `#/refund`）

> 未解锁模板的提示词不会下发给前端，解锁后由 API 校验会话再返回。

## 目录结构

```
index.html / style.css / app.js / config.js   前端（config.js 配置 API 地址）
og-image.png                                 社交分享卡片（1200×630）
scripts/build-seo.mjs                        生成模板分享落地页、sitemap.xml、robots.txt（零依赖 Node 18+）
templates/<id>/index.html                    每条模板的静态分享/搜索落地页（脚本生成，勿手改）
sitemap.xml / robots.txt                     搜索引擎收录文件（脚本生成）
.github/workflows/seo-pages.yml              每日定时刷新落地页与 sitemap（也可手动触发）
server/
  wrangler.toml      Worker 配置（D1、KV、路由、环境变量）
  migrations/        0001_init.sql 建表 · 0002_seed.sql 初始分类与示例模板 · 0005_trim_categories.sql 仅保留 6 个设计分类 · 0006_add_retouch_category.sql 新增「产品精修」分类 · 0007_template_ratio.sql 模板封面比例字段与按分类补值
  src/index.js       Worker 入口
  src/app.js         路由与业务接口
  src/media.js       封面图类型嗅探、key 校验与生成
  src/aliyun.js      阿里云 DirectMail 发信与签名
  src/alipay.js      支付宝 RSA2 签名/验签与下单链接
  src/util.js        哈希、校验、金额解析等
  src/plans.js       套餐与价格（10/30/50/299）
  test/              单元测试
```

## API 一览

- 公开：`GET /api/catalog`、`GET /api/templates/:id`（未解锁不含提示词）、`GET /api/pay/alipay/return`、`GET /api/media/:key`（封面图，长缓存）
- 登录与注册：`POST /api/auth/email-code`（发送登录/注册邮箱验证码）、`POST /api/auth/register`（邮箱验证码 + 设置密码注册，注册即登录；已注册邮箱返回 409，仅存未设密码老账号可借此补设）、`POST /api/auth/verify`（验证码登录，仅限已注册账号）、`POST /api/auth/login`（邮箱 + 密码登录）、`POST /api/auth/password/code`（发送设置/重置密码邮箱验证码）、`POST /api/auth/password/reset`（验证邮箱并重置密码，仅限已注册账号，吊销旧会话并返回新 token）、`POST /api/auth/logout`
- 用户：`GET /api/me`、`POST /api/templates/:id/unlock`、`POST /api/templates/:id/favorite`
- 支付：`POST /api/orders`、`GET /api/orders/:id`、`POST /api/pay/alipay/notify`（支付宝回调）
- 后台（需管理员会话）：`GET/POST /api/admin/templates`、`PUT/DELETE /api/admin/templates/:id`、`GET/POST /api/admin/categories`、`PUT/DELETE /api/admin/categories/:id`、`GET /api/admin/orders`、`GET /api/admin/users`（注册用户列表与汇总统计）、`POST /api/admin/media`（multipart 上传封面图，返回 `/api/media/...`）
- 标签字段 `tags`：目录、详情与后台模板接口均以字符串数组返回；后台新增/修改模板时可传数组或用逗号/空格/顿号分隔的字符串，服务端规范化去重入库（D1 `templates.tags` 为逗号分隔文本，迁移见 `server/migrations/0003_tags.sql`）；标签筛选由前端基于目录数据完成（`#/category/all?tag=电商,主图`，多个标签为 AND）
- 比例字段 `ratio`：目录、详情与后台模板接口返回（D1 `templates.ratio`，迁移见 `server/migrations/0007_template_ratio.sql`）；格式为 `W:H`（如 `1:1`、`3:4`、`16:9`），空字符串表示按封面原图比例完整展示、不裁切；后台修改模板不传 `tool`/`ratio` 时保留原值

## 本地开发

```bash
# 前端：任意静态服务器
npx serve .            # 或 python3 -m http.server 8000

# 后端
cd server
npm install
cp ../.env.example .dev.vars   # 填入 AUTH_SECRET 等；本地联调可设 ALIYUN_MAIL_DRY_RUN=1
npm run db:migrate:local
npm run dev            # http://127.0.0.1:8787
npm test               # 单元测试
```

本地联调时把 `config.js` 的 `apiBase` 临时改成 `http://127.0.0.1:8787`（`SITE_ORIGINS` 已放行 localhost）。

## 上线密钥

已在线上配置：`AUTH_SECRET`、`ADMIN_EMAILS=solyoungwork@gmail.com,2665494832@qq.com`、`SITE_URL=https://lunasol.work`、`SITE_ORIGINS`、`ALIPAY_GATEWAY`、`ALIYUN_MAIL_ACCESS_KEY_ID` / `ALIYUN_MAIL_ACCESS_KEY_SECRET`（RAM 用户 `lunasol-mail`，仅授予 `AliyunDirectMailFullAccess`）、`ALIYUN_MAIL_ACCOUNT=lunasol@mail.lunasol.work`。

还需在 `server/` 下执行（值来自支付宝开放平台）：

```bash
npx wrangler secret put ALIPAY_APP_ID
npx wrangler secret put ALIPAY_PRIVATE_KEY           # 应用私钥（PKCS8 或 PKCS1 PEM）
npx wrangler secret put ALIPAY_PUBLIC_KEY            # 支付宝公钥（不是应用公钥）
# 可选：npx wrangler secret put ALIPAY_SELLER_ID
npx wrangler deploy
```

支付宝应用需开通「电脑网站支付」/「手机网站支付」，回调地址为 `https://lunasol-api.solyoung.top/api/pay/alipay/notify`（无需在支付宝后台单独配置，随下单参数传递）。

## 部署

### 后端 Worker + D1

```bash
cd server
npm install
npx wrangler d1 create lunasol-db       # 已创建，database_id 已写入 wrangler.toml
npm run db:migrate                      # 应用迁移到线上 D1
npx wrangler deploy
```

### 前端 GitHub Pages

推送到 `main` 分支后由仓库 Pages（Branch: main / root）自动发布。`config.js` 的 `apiBase` 指向线上 API。

## 后台使用

1. 用 `ADMIN_EMAILS` 中的邮箱在 `/#/register` 注册（验证邮箱并设置密码），或在 `/#/login` 用密码 / 验证码登录
2. 导航出现「后台」，进入 `/#/admin`
3. 模板管理：左侧模板库支持搜索（标题 / 分类 / 标签）与按分类筛选，列表展示分类、封面比例、积分；右侧编辑器分「基础信息 / 封面图 / 提示词内容」三段，不再选择「适用工具」（全站全模型通用），「检索标签」用逗号或空格分隔（最多 10 个、每个 ≤12 字）并可从常用标签快捷追加，「参数建议」按当前比例动态提供「比例 X:Y」及写实摄影 / 商业质感 / 柔和光影 / 留白构图 / 4K 高清快捷追加；封面图支持任意比例上传（点击选择、拖拽或直接 Ctrl+V 粘贴截图，自动进图床），上传后自动识别原图尺寸与比例并匹配展示比例，「展示比例」可自选原图比例（不裁切）或 1:1 / 3:4 / 4:3 / 4:5 / 5:4 / 2:3 / 3:2 / 9:16 / 16:9，切换分类时会给出该分类建议比例（电商主图 / 产品包装 / Logo / 产品精修 1:1，详情页 / 海报 / 社媒 3:4）并自动带入，也可填写外链；新建模板编辑中自动暂存草稿，支持「发布并继续新建」批量录入（保留分类与比例），编辑已有模板可「复制为新模板」，保存后立即发布并可一键前台预览
4. 用户管理：汇总注册用户 / 已设密码 / 永久会员 / 付费用户与累计付费，列表展示邮箱（管理员标记）、注册时间、积分余额、会员、密码状态、解锁/收藏、有效登录会话与累计付费，支持搜索邮箱或用户 ID 及按会员/付费/密码状态筛选
5. 分类管理：左侧分类列表 + 右侧表单（有模板的分类不可删除）；订单管理：按状态筛选与搜索订单号/邮箱/商品

## 域名与 DNS

站点域名 `lunasol.work` 注册在腾讯云 DNSPod（NS：`merak.dnspod.net` / `triangulum.dnspod.net`），仓库根目录 `CNAME=lunasol.work`，GitHub Pages 已绑定并启用 HTTPS。

当前 DNSPod 记录：

- `@` A `185.199.108.153`、`185.199.109.153`；`@` AAAA `2606:50c0:8000::153`（GitHub Pages）
- `www` CNAME `solyoung-ai.github.io.`
- `mail` TXT `v=spf1 include:spf1.dm.aliyun.com -all`、`mail` MX `mx01.dm.aliyun.com`（优先级 10）
- `_dmarc.mail` TXT `v=DMARC1;p=none;rua=mailto:dmarc_report@service.aliyun.com`
- `aliyun-cn-hangzhou._domainkey.mail` TXT（DirectMail DKIM）

说明：DNSPod 免费版对同一主机负载均衡记录数有限制（当前 `@` 已放 2 条 A + 1 条 AAAA，站点可正常访问）。如需补齐 GitHub Pages 4 条 A 或把 API 迁到 `api.lunasol.work`，建议把 `lunasol.work` 的 NS 迁到 Cloudflare（与 `solyoung.top` 一致），届时同步更新 `server/wrangler.toml` 的 `SITE_URL` / `SITE_ORIGINS`、`config.js` 的 `apiBase` 并 `npx wrangler deploy`。

## 分享与 SEO

- 模板详情页「分享」按钮：优先调用系统分享，桌面端复制链接 `https://lunasol.work/templates/<id>/`
- `templates/<id>/index.html` 是按模板生成的静态落地页：包含独立的 `<title>` / description / canonical / OG / Twitter 卡片 / JSON-LD，以及按模板比例展示的封面、分类、全模型通用标识与「进入模板详情」按钮；抓取不到接口数据的爬虫也能看到完整摘要
- 模板新增或修改后刷新落地页（脚本只读取公开的 `/api/catalog`，不包含未解锁提示词）：

  ```bash
  node scripts/build-seo.mjs                                  # 默认读取 config.js 的 apiBase
  LS_API_BASE=http://127.0.0.1:8787 node scripts/build-seo.mjs # 本地联调
  ```

  仓库已配置 GitHub Actions（`.github/workflows/seo-pages.yml`），每天定时刷新 `templates/`、`sitemap.xml`、`robots.txt` 并自动提交；也可以在 Actions 页面手动 Run workflow。
- 登录页支持 `#/login?next=<站内 hash 路由>`：从模板解锁、收藏、购买跳转登录后，会自动回到来源页；`#/login` 默认「密码登录」（可在「密码登录 / 验证码登录」间切换），表单下方有「立即注册」按钮进入 `#/register`；注册必须验证邮箱并同时设置登录密码，验证码登录与「忘记密码」仅限已注册账号；`#/reset-password` 支持忘记密码与登录后验证邮箱修改密码
- 密码规则：8-64 位且同时包含字母和数字；密码用 PBKDF2-HMAC-SHA256（10 万次迭代、随机盐）存储，数据库只存哈希；密码登录失败有邮箱 / IP 双维度限流，重置密码后吊销该用户全部旧会话
- 协议与售后说明为前端静态内容（`app.js` 内 `LEGAL_PAGES`），页脚与登录页均有入口；上线前请按实际经营主体与客服邮箱再核对一遍文案

## 模板真实内容

当前 D1 中仍是 6 条占位示例模板（不编造真实内容）。SolYoung 提供真实提示词与封面图后，直接通过后台逐条编辑替换；封面图可在后台直接上传（存入 KV 图床 `lunasol-media`，通过 `/api/media/...` 访问），也支持外部 URL 或仓库内站内相对路径。

示例模板已在 `0003_tags.sql` 中按分类预置默认标签（如 `电商,主图,高转化,产品展示`），替换真实内容时可在后台「检索标签」一并修改；`scripts/build-seo.mjs` 会将标签写入落地页的 keywords、描述、JSON-LD 与标签链接，后台改完后可手动运行脚本或等每日定时任务刷新。
