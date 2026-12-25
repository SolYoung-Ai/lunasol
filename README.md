# LunaSol · 设计师AI工作台

设计师 AI 提示词模板网站：积分制解锁（10 元 = 100 积分，单模板 10–50 积分），永久订阅 299 元解锁全站。

## 当前状态

- 极简响应式单页站，12 个分类各 1 条示例模板（内容与封面图仍为占位，待 SolYoung 提供真实内容后在后台替换）
- 前端：GitHub Pages 静态站点（`index.html` / `style.css` / `app.js` / `config.js`）
- 后端：Cloudflare Worker `lunasol-api`（`server/`）+ D1 数据库 `lunasol-db`
- 已上线地址：
  - 站点：https://solyoung-ai.github.io/lunasol/
  - API：https://lunasol-api.solyoung.top
- 已完成接入：
  1. 阿里云邮件推送（DirectMail）邮箱验证码登录：发码限频、10 分钟有效、单次使用、错误次数限制、30 天会话
  2. 支付宝电脑/手机网站支付下单 + 异步回调 RSA2 验签，金额/应用校验，幂等到账：积分包发积分、299 元开通永久会员
  3. D1 持久化：users / sessions / email_codes / templates / categories / unlocks / favorites / orders；前端仅存会话 token
  4. 后台管理员鉴权（`ADMIN_EMAILS` 白名单）：模板增删改、分类管理、订单查看
- 待配置线上密钥后启用登录与支付（见下方「上线密钥」）；待绑定正式域名（见「域名绑定」）

## 页面

首页 / 分类（筛选+排序+搜索）/ 模板详情（锁定、扣积分解锁、一键复制）/ 定价 / 登录 / 个人中心（积分、已解锁、收藏、订单）/ 后台（仅管理员）

> 未解锁模板的提示词不会下发给前端，解锁后由 API 校验会话再返回。

## 目录结构

```
index.html / style.css / app.js / config.js   前端（config.js 配置 API 地址）
server/
  wrangler.toml      Worker 配置（D1、路由、环境变量）
  migrations/        0001_init.sql 建表 · 0002_seed.sql 初始分类与 12 条示例模板
  src/index.js       Worker 入口
  src/app.js         路由与业务接口
  src/aliyun.js      阿里云 DirectMail 发信与签名
  src/alipay.js      支付宝 RSA2 签名/验签与下单链接
  src/util.js        哈希、校验、金额解析等
  src/plans.js       套餐与价格（10/30/50/299）
  test/              单元测试
```

## API 一览

- 公开：`GET /api/catalog`、`GET /api/templates/:id`（未解锁不含提示词）、`GET /api/pay/alipay/return`
- 登录：`POST /api/auth/email-code`、`POST /api/auth/verify`、`POST /api/auth/logout`
- 用户：`GET /api/me`、`POST /api/templates/:id/unlock`、`POST /api/templates/:id/favorite`
- 支付：`POST /api/orders`、`GET /api/orders/:id`、`POST /api/pay/alipay/notify`（支付宝回调）
- 后台（需管理员会话）：`GET/POST /api/admin/templates`、`PUT/DELETE /api/admin/templates/:id`、`GET/POST /api/admin/categories`、`PUT/DELETE /api/admin/categories/:id`、`GET /api/admin/orders`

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

## 上线密钥（需 SolYoung 提供/配置）

已在线上配置：`AUTH_SECRET`（随机生成）、`ADMIN_EMAILS=solyoungwork@gmail.com`、`SITE_URL`、`SITE_ORIGINS`、`ALIPAY_GATEWAY`。

还需在 `server/` 下执行（值来自阿里云 / 支付宝开放平台）：

```bash
npx wrangler secret put ALIYUN_MAIL_ACCESS_KEY_ID
npx wrangler secret put ALIYUN_MAIL_ACCESS_KEY_SECRET
npx wrangler secret put ALIYUN_MAIL_ACCOUNT          # 发信地址（需在 DirectMail 控制台验证）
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

1. 用 `ADMIN_EMAILS` 中的邮箱在 `/#/login` 走验证码登录
2. 导航出现「后台」，进入 `/#/admin`
3. 模板管理：新增/编辑/删除模板（标题、分类、工具、10–50 积分、封面图 URL 或站内相对路径、中英文提示词、参数、技巧）
4. 分类管理：新增/编辑/删除分类（有模板的分类不可删）；订单查看：全部订单与用户邮箱、支付状态

## 域名绑定（待 SolYoung 提供正式域名）

当前 API 临时使用 `lunasol-api.solyoung.top`（复用已接入 Cloudflare 的 `solyoung.top` 区域，避开国内不可达的 workers.dev）。正式域名确定后：

1. 在 Cloudflare 接入站点域名（如 `example.com`）
2. 改 `server/wrangler.toml` 的 `routes` 为正式 API 域名（如 `api.example.com`）并 `npx wrangler deploy`
3. 改 `server/wrangler.toml` 的 `SITE_URL=https://example.com` 与 `SITE_ORIGINS=https://example.com` 并 deploy
4. 改 `config.js` 的 `apiBase` 为 `https://api.example.com` 并推送
5. GitHub Pages 绑定自定义域名：仓库 Settings → Pages → Custom domain 填站点域名（或在仓库根目录加 `CNAME` 文件），并在 Cloudflare DNS 添加对应 CNAME 记录

## 模板真实内容

当前 D1 中仍是 12 条占位示例模板（不编造真实内容）。SolYoung 提供真实提示词与封面图后，直接通过后台逐条编辑替换；封面图支持外部 URL 或随前端一起放在仓库的站内相对路径。
