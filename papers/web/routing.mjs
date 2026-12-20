export const DEFAULT_BASE = "";

// Preserve gateway prefixes and custom ports. The settings value is a base,
// while the two request paths are controlled by the application.
export function normalizeBase(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!/^https:\/\//i.test(value) || value.length > 1800 || /[\s\\?#\u0000-\u001f\u007f]/.test(value)) {
    throw Error("请填写完整的 HTTPS 服务基础地址，不含查询参数或片段。");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error("服务基础地址无效。");
  }
  if (url.username || url.password || value.slice(8).split("/")[0].includes("@")) {
    throw Error("请将凭据填在密钥栏。");
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (/\/(?:models|chat\/completions)$/i.test(path))
    throw Error("请填写基础地址，去掉末尾的 /models 或 /chat/completions。");
  if (/%(?:2f|5c|00|0a|0d)/i.test(path)) throw Error("服务基础地址含无效的路径字符。");
  return url.origin + path;
}
export function modelEndpoint(base, action) {
  if (!["models", "chat/completions"].includes(action)) throw Error("未知的模型接口。");
  return normalizeBase(base) + "/" + action;
}
export function matchesModelEndpoint(url, base) {
  return url === base + "/models" || url === base + "/chat/completions";
}
export const PDF_LIMIT = 32 * 1024 * 1024;
const journalHosts = new Set([
  "journals.plos.org",
  "elifesciences.org",
  "www.nature.com",
  "www.frontiersin.org",
  "bmjopen.bmj.com",
  "www.mdpi.com",
  "www.biorxiv.org",
  "www.medrxiv.org",
  "aclanthology.org",
  "proceedings.mlr.press",
  "openreview.net",
]);
export function secureUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.username && !u.password && !u.port ? u : null;
  } catch {
    return null;
  }
}
export function routeKind(raw) {
  const u = secureUrl(raw);
  if (!u || u.href.length > 2400) return "";
  const p = u.pathname;
  if (u.hostname === "api.datacite.org" && /^\/dois(?:\/|$)/.test(p)) return "metadata";
  if (u.hostname === "api.crossref.org" && /^\/works(?:\/|$)/.test(p)) return "metadata";
  if (u.hostname === "api.openalex.org" && /^\/works\/(?:https:\/\/doi\.org\/|doi:|10\.)/i.test(p))
    return "metadata";
  if (u.hostname === "www.ebi.ac.uk" && p === "/europepmc/webservices/rest/search") return "metadata";
  if (
    ["arxiv.org", "export.arxiv.org"].includes(u.hostname) &&
    /^\/pdf\/(?:[a-z.-]+\/)?[\d.]+(?:v\d+)?(?:\.pdf)?\/?$/i.test(p)
  )
    return "pdf";
  if (
    ["europepmc.org", "www.europepmc.org", "pmc.ncbi.nlm.nih.gov"].includes(u.hostname) &&
    /^\/articles\/PMC\d+(?:\/|$)/i.test(p)
  )
    return "pdf";
  if (
    journalHosts.has(u.hostname) &&
    (/\.pdf\/?$/i.test(p) ||
      /\/(?:pdf|file|pdfdirect)(?:\/|$)/i.test(p) ||
      (u.hostname === "journals.plos.org" && /\/article\/file$/.test(p)))
  )
    return "pdf";
  return "";
}
