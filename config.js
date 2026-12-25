// 后端 API 地址。部署 Worker 后填入 https://<worker>.<subdomain>.workers.dev
// 绑定自定义域名后改成 https://api.<域名>，同时更新 server/wrangler.toml 的 SITE_URL / SITE_ORIGINS。
window.LS_CONFIG = { apiBase: "https://lunasol-api.solyoung.top" };
