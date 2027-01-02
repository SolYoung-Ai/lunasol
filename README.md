# LunaSol · 设计师 AI 提示词模板站

设计师 AI 提示词模板网站：积分制解锁（10 元 = 100 积分；模板按组定价，每个模板含多张图片及一一对应的提示词，后台可自定义每组的积分价格），299 元永久会员解锁全站。前台为纯静态 SPA，后端为 Cloudflare Worker + D1 + KV。

- 站点：https://lunasol.work （GitHub Pages）
- API：https://lunasol-api.solyoung.top （Cloudflare Worker）

## 技术栈与目录

```
index.html / app.js / style.css / config.js   前端 SPA（hash 路由，config.js 配置 apiBase）
scripts/build-seo.mjs                         生成模板分享落地页、sitemap.xml、robots.txt
templates/<id>/index.html                     模板 SEO 落地页（脚本生成，勿手改）
sitemap.xml / robots.txt                      构建产物
.github/workflows/seo-pages.yml               每日定时重建 SEO 文件
server/
  wrangler.toml      Worker 配置（路由、D1、KV、非敏感环境变量）
  migrations/        D1 迁移（0001~0008）
  src/index.js       Worker 入口
  src/app.js         路由与业务逻辑（认证、模板、订单、后台）
  src/util.js / password.js / media.js / tags.js / plans.js
  src/aliyun.js      阿里云 DirectMail 发信
  src/alipay.js      支付宝 RSA2 签名与验签
  test/              单元测试
```

## 功能概览

- 7 个设计分类：电商主图、商品详情页、海报设计、产品包装、Logo 与品牌、社交媒体图、产品精修。
- 首页 Hero 下方「适配生图 AI · 全模型通用」横向轮播（`app.js` 中 `AI_TOOLS`，14 个主流生图模型（全部带官方 logo））。
- 登录：默认密码登录，可切换邮箱验证码登录；注册必须验证邮箱并设置密码；支持忘记密码重置（吊销旧会话）。
- 模板：标签检索（AND）、搜索、排序；封面比例按模板独立设置（`ratio`，支持任意 W:H 或留空按原图不裁切），后台按分类给出推荐比例。
- 管理后台（仅管理员，导航中显示为「管理后台」）：模板管理、分类管理、用户管理、订单管理、共创审核、封面图上传（KV 图床）。管理员通过 `ADMIN_EMAILS` 密钥配置，不在仓库中出现；非管理员访问接口一律 403。
- 共创（所有登录用户）：提交整组模板 → 管理后台审核 → 通过后发放 50–100 积分；只能看到自己的提交。
- 共创计划（推广返佣）：统一 50% 返佣（订单实付 50%，无 30%/40% 等级）；入驻需填姓名、联系邮箱/手机或微信、推广渠道（多选）、粉丝/私域量级、主要平台账号、推广方式、补充说明、支付宝收款信息；后台「共创计划」管理可见并根据需要修改这些资料、冻结/取消资格、生成月结结算单与标记打款。
- 未解锁模板的提示词不会下发给前端，仅在服务端校验权限后返回。

## 本地开发

```bash
# 前端：静态服务器
python3 -m http.server 8000

# 后端
cd server
npm install
cp ../.env.example .dev.vars   # 填入本地测试值；本地联调可设 ALIYUN_MAIL_DRY_RUN=1
npm run db:migrate:local
npm run dev                    # http://127.0.0.1:8787
npm test                       # 单元测试
```

本地联调时把 `config.js` 的 `apiBase` 临时改为 `http://127.0.0.1:8787`（仅本地主机允许 localhost 来源）。

## 环境变量与密钥

`server/wrangler.toml` 的 `[vars]` 只放非敏感配置（`SITE_URL`、`SITE_ORIGINS`、`ALIPAY_GATEWAY`、邮件别名等）。
以下内容通过 `npx wrangler secret put <NAME>` 配置，不要写入仓库：

- `AUTH_SECRET`：会话/验证码哈希密钥（随机 32 字节 hex）
- `ADMIN_EMAILS`：管理员邮箱白名单，逗号分隔（需先用该邮箱注册并设置密码）
- `ALIYUN_MAIL_ACCESS_KEY_ID` / `ALIYUN_MAIL_ACCESS_KEY_SECRET` / `ALIYUN_MAIL_ACCOUNT`
- `ALIPAY_APP_ID` / `ALIPAY_PRIVATE_KEY` / `ALIPAY_PUBLIC_KEY` / `ALIPAY_SELLER_ID`（可选）

`CLOUDFLARE_ACCOUNT_ID` 如本机有多个账号可在部署时通过环境变量指定。

## 部署

```bash
# 后端（先应用迁移）
cd server
npx wrangler d1 migrations apply lunasol-db --remote
npx wrangler deploy

# 前端：push 到 main 后 GitHub Pages 自动发布
# 静态资源改动后请递增 index.html 中 app.js?v= / style.css?v= 版本号
```

后台新增/修改/删除模板后需刷新 SEO 落地页：`node scripts/build-seo.mjs`（或等每日 Actions 任务）。

## 安全要点

- 写操作校验 `Origin` 白名单；管理员接口要求管理员会话。
- 密码 PBKDF2-HMAC-SHA256（10 万次 + 随机盐），仅存哈希；密码失败按邮箱/IP 限流；重置密码吊销旧会话；会话 token 仅存 SHA-256。
- 邮箱验证码 10 分钟有效、最多 5 次尝试、60 秒冷却、单邮箱/单 IP 日上限；验证码哈希绑定使用场景（`login` 用于登录/注册，`password` 用于设置/重置密码），登录验证码不能用于重置密码。
- 验证码校验先于账号存在性判断，未持有验证码无法枚举注册邮箱。
- 下单接口按账号限流（10 分钟 10 笔）；支付宝回调 RSA2 验签 + 金额/应用校验 + 幂等到账。
- 上传仅管理员，按文件头识别图片类型（禁 SVG），≤5MB，随机 key，响应带 `nosniff`。
- 管理员账号建议使用独立强密码，并开启邮箱/Cloudflare/GitHub 账号的双重验证。
- 本地 `server/.dev.vars` 与 `.workbuddy/` 已被 `.gitignore` 忽略，请勿打包或提交。
