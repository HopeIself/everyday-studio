import {
  DEFAULT_BASE,
  normalizeBase,
  matchesModelEndpoint,
  routeKind,
  secureUrl,
  PDF_LIMIT,
} from "./routing.mjs";
export async function request(url, options = {}) {
  const isModel = options.modelBase !== undefined;
  const base = isModel ? normalizeBase(options.modelBase) : "";
  if (isModel && !matchesModelEndpoint(url, base)) throw Error("模型接口与当前服务地址不匹配。");
  if (!isModel && (options.key || !secureUrl(url))) throw Error("论文来源地址无效。");
  const kind = isModel ? "model" : routeKind(url);
  const timeout = AbortSignal.timeout(
    options.timeout ||
      (kind === "model"
        ? 120000
        : new URL(url).hostname === "www.ebi.ac.uk"
          ? 45000
          : kind === "metadata"
            ? 21000
            : 65000),
  );
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let res;
  try {
    const headers = {};
    if (isModel && options.key) headers.Authorization = "Bearer " + options.key;
    if (options.body) headers["Content-Type"] = "application/json";
    res = await fetch(url, {
      method: options.body ? "POST" : "GET",
      body: options.body,
      headers,
      signal,
      credentials: "omit",
      redirect: isModel ? "error" : "follow",
      referrerPolicy: "no-referrer",
    });
  } catch (e) {
    if (options.signal?.aborted) throw e;
    if (isModel)
      throw Error(
        signal.aborted
          ? "模型服务响应超时，请重试。"
          : "连接模型服务失败。请核对基础地址和网络；托管网页直连自定义服务时，需要服务允许浏览器跨域访问。",
      );
    throw Error(
      signal.aborted ? "来源响应超时，请重试。" : "无法读取该来源，请检查网络或改用本地 PDF。",
    );
  }
  if (!res.ok) {
    const status = res.status;
    if (isModel)
      throw Error(
        {
          401: "模型服务未通过身份验证，请核对 API 密钥。",
          402: "模型服务余额不足。",
          403: "模型服务拒绝访问，请核对授权。",
          404: "接口或模型不存在，请核对基础地址和模型 ID。",
          429: "模型服务请求频繁或额度不足，请稍后重试。",
        }[status] || "模型服务调用失败（HTTP " + status + "）。",
      );
    throw Error("来源返回 HTTP " + status + "。");
  }
  return res;
}
export async function fetchPdf(url, signal) {
  const res = await request(url, { signal });
  if (Number(res.headers.get("content-length")) > PDF_LIMIT) throw Error("原文超过 32 MB。");
  const reader = res.body.getReader();
  const pieces = [];
  let n = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      n += part.value.length;
      if (n > PDF_LIMIT) {
        await reader.cancel();
        throw Error("原文超过 32 MB。");
      }
      pieces.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(n);
  let offset = 0;
  for (const piece of pieces) {
    bytes.set(piece, offset);
    offset += piece.length;
  }
  if (!new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-"))
    throw Error("该链接返回了网页，未取得 PDF 文件。");
  return bytes;
}
