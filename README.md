# LunaSol · 设计师AI工作台

设计师 AI 提示词模板网站：积分制解锁（10 元 = 100 积分，单模板 10–50 积分），永久订阅 299 元解锁全站。

## 当前状态（初版）
- 极简风格，响应式，12 个分类各 1 个示例模板（内容待替换）
- 页面：首页 / 分类（筛选+排序+搜索）/ 模板详情（锁定、扣积分解锁、一键复制）/ 定价 / 登录 / 个人中心（积分、已解锁、收藏、订单）/ 简单后台（模板增删）
- 状态暂存浏览器 localStorage，为前端演示版

## 本地运行
直接用浏览器打开 `index.html`，或：
```bash
npx serve .
```

## 部署
- GitHub Pages：仓库 Settings → Pages → Branch: main / root，保存后得到默认地址
- 或 Vercel：导入本仓库，框架选 Other，无构建命令，输出目录 `.`
- 域名后续绑定，不在初版范围

## 待接入（占位已留，见 app.js 顶部 TODO 与 .env.example）
1. **阿里云邮箱验证码登录**：`POST /api/auth/email-code` 发码、`POST /api/auth/verify` 校验建会话
2. **支付宝支付**：`POST /api/orders` 创建订单跳转支付宝；`POST /api/pay/alipay/notify` 回调验签后发积分 / 开通永久会员（299 元）
3. **数据库**：users(email, points, forever) / templates(cat, title, tool, points, prompt_zh, prompt_en, params, tips, cover) / unlocks / favorites / orders；前端 `store` 层替换为 API 调用
4. **后台鉴权**：管理员账号校验后才能进 /#/admin
5. **真实内容**：替换 data.js 示例模板与封面图

## 结构
- `index.html` 入口 · `style.css` 样式 · `data.js` 分类/示例模板/定价 · `app.js` 路由与业务逻辑
