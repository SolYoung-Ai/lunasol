// 模板标签规范化：后台可提交数组或字符串（逗号 / 空格 / 顿号 / 井号分隔）
// 入库统一为英文逗号分隔的文本，读取时解析为数组

export const MAX_TAGS = 10;
export const MAX_TAG_LEN = 12;

const SEP = /[#\s,，、;；|]+/;

function splitTags(raw) {
  const parts = [];
  const push = (value) => {
    String(value == null ? "" : value)
      .split(SEP)
      .forEach((s) => parts.push(s));
  };
  if (Array.isArray(raw)) raw.forEach(push);
  else push(raw);
  return parts.map((s) => s.replace(/^#+/, "").trim()).filter(Boolean);
}

// 宽松解析：用于读取数据库内容或兜底旧数据，超限时截断而不报错
export function parseTags(raw) {
  const seen = new Set();
  const out = [];
  for (const part of splitTags(raw)) {
    const tag = part.slice(0, MAX_TAG_LEN);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

// 严格校验：后台保存时使用，超长或超过数量抛出中文错误
export function normalizeTags(raw) {
  const seen = new Set();
  const out = [];
  for (const part of splitTags(raw)) {
    if (part.length > MAX_TAG_LEN) {
      throw new Error(`单个标签不能超过 ${MAX_TAG_LEN} 个字：${part.slice(0, 20)}`);
    }
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    if (out.length >= MAX_TAGS) throw new Error(`最多填写 ${MAX_TAGS} 个标签`);
    seen.add(key);
    out.push(part);
  }
  return out;
}

export function tagsToDb(tags) {
  return (Array.isArray(tags) ? tags : []).join(",");
}
