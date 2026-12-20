import { request } from "./network.mjs";
import { secureUrl } from "./routing.mjs";
const dc = "https://api.datacite.org/dois";
const cr = "https://api.crossref.org/works";
const ep = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
export const providers = ["arXiv", "Europe PMC", "Crossref"];
const strip = (s) =>
  String(s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(?:amp|lt|gt|quot|nbsp);/g,
      (m) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&nbsp;": " " })[m],
    )
    .replace(/\s+/g, " ")
    .trim();
function asPdf(url) {
  if (!url) return "";
  const src = String(url).replace(/^http:\/\//i, "https://");
  return secureUrl(src)?.href || "";
}
const unique = (list) => Array.from(new Set(list.filter(Boolean)));
export const catalogVersion = 2;

function normalizedDoi(input) {
  let value = String(input || "")
    .trim()
    .replace(/^doi:\s*/i, "");
  if (/^https?:\/\/(?:dx\.)?doi\.org\//i.test(value)) {
    try {
      value = decodeURIComponent(new URL(value).pathname.slice(1));
    } catch {
      return "";
    }
  }
  return /^10\.\d{4,9}\/\S+$/i.test(value) ? value.toLowerCase() : "";
}
function identifiers(input) {
  const value = input.trim().replace(/[?#].*$/, "");
  const doi = normalizedDoi(input);
  const id = (doi || value)
    .replace(
      /^(?:https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/|(?:doi:\s*)?10\.48550\/arxiv\.|arxiv:\s*)/i,
      "",
    )
    .replace(/\.pdf$/i, "");
  const ax = /^(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?$/i.test(id) ? id : "";
  return { doi, ax };
}
const json = async (url, signal) => (await request(url, { signal })).json();
export function fromDatacite(item) {
  const a = item.attributes;
  const ax =
    (a.url || "").match(/arxiv\.org\/abs\/(.+?)(?:[?#]|$)/i)?.[1] ||
    normalizedDoi(a.doi).replace(/^10\.48550\/arxiv\./i, "");
  const subject = a.subjects?.find((x) => x.subjectScheme === "arXiv")?.subject || "";
  return {
    id: "arxiv:" + ax.toLowerCase().replace(/v\d+$/, ""),
    source: "arXiv",
    title: strip(a.titles?.[0]?.title),
    authors: (a.creators || [])
      .map((x) => strip([x.givenName, x.familyName].filter(Boolean).join(" ") || x.name))
      .filter(Boolean),
    year: Number(a.publicationYear) || 0,
    venue: "arXiv",
    tag: strip(subject.match(/\(([^)]+)\)/)?.[1] || ""),
    doi: a.doi,
    landing: "https://arxiv.org/abs/" + ax,
    pdfs: ["https://arxiv.org/pdf/" + ax],
    abstract: strip(a.descriptions?.find((x) => x.descriptionType === "Abstract")?.description),
  };
}
function fromPmc(a) {
  const pmc = a.pmcid,
    links = a.fullTextUrlList?.fullTextUrl || [];
  const pdfs = links
    .filter(
      (l) =>
        /^pdf$/i.test(l.documentStyle) &&
        !["Subscription required", "Subscription", "Restricted"].includes(l.availability),
    )
    .map((l) => asPdf(l.url));
  if (pmc && a.hasPDF === "Y") pdfs.push("https://europepmc.org/articles/" + pmc + "?pdf=render");
  const doi = normalizedDoi(a.doi),
    sourceId = a.source && a.id ? "pmc:" + a.source + "-" + a.id : "";
  return {
    id: doi ? "doi:" + doi : sourceId,
    sourceId,
    source: "Europe PMC",
    title: strip(a.title),
    authors:
      a.authorList?.author?.map((x) => strip(x.fullName || x.collectiveName)).filter(Boolean) ||
      [strip(a.authorString)].filter(Boolean),
    year: Number(a.pubYear) || 0,
    venue: strip(a.journalInfo?.journal?.title || a.journalTitle || "Europe PMC"),
    tag: "",
    doi,
    landing: sourceId
      ? "https://europepmc.org/article/" + encodeURIComponent(a.source) + "/" + encodeURIComponent(a.id)
      : "",
    pdfs: unique(pdfs),
    abstract: strip(a.abstractText),
  };
}
export function fromCrossref(a) {
  const doi = normalizedDoi(a.DOI);
  return {
    id: doi ? "doi:" + doi : "",
    source: "Crossref",
    doi,
    title: strip(a.title?.[0]),
    authors: (a.author || [])
      .map((x) => strip([x.given, x.family].filter(Boolean).join(" ") || x.name))
      .filter(Boolean),
    year: Number((a.published || a.issued)?.["date-parts"]?.[0]?.[0]) || 0,
    venue: strip(a["container-title"]?.[0] || a.publisher || "Crossref"),
    tag: "",
    landing: doi ? "https://doi.org/" + doi : "",
    pdfs: unique(
      (a.link || [])
        .filter((l) => l["content-type"] === "application/pdf" || /\.pdf(?:$|\?)/i.test(l.URL || ""))
        .map((l) => asPdf(l.URL)),
    ),
    abstract: strip(a.abstract),
  };
}
export async function searchSource(source, term, signal) {
  const { doi, ax } = identifiers(term);
  if (source === "arXiv") {
    if (doi && !ax) return [];
    const params = new URLSearchParams({
      "client-id": "arxiv.content",
      query: term,
      "page[size]": "14",
    });
    const data = await json(
      ax ? dc + "/10.48550/arxiv." + ax.replace(/v\d+$/i, "") : dc + "?" + params,
      signal,
    );
    return (Array.isArray(data.data) ? data.data : [data.data]).filter(Boolean).map(fromDatacite);
  }
  if (ax) return [];
  if (source === "Crossref") {
    const url = doi
      ? cr + "/" + doi.split("/").map(encodeURIComponent).join("/")
      : cr + "?" + new URLSearchParams({ "query.bibliographic": term, rows: "12" });
    const data = await json(url, signal);
    return (doi ? [data.message] : data.message.items || [])
      .filter(Boolean)
      .map(fromCrossref)
      .filter((x) => x.title);
  }
  const query = doi
    ? 'DOI:"' + doi.replace(/"/g, "") + '"'
    : "(" + term + ") AND OPEN_ACCESS:Y AND HAS_PDF:Y";
  const data = await json(
    ep + "?" + new URLSearchParams({ query, format: "json", resultType: "core", pageSize: "12" }),
    signal,
  );
  return (data.resultList?.result || []).map(fromPmc).filter((x) => x.title);
}
function recordKey(p) {
  // Without a provider identity, keep each distinct source record's links attached to it.
  return (
    "record:" +
    JSON.stringify([p.source, p.title, p.authors, p.year, p.venue, p.landing, p.pdfs, p.abstract])
  );
}
function paperIdentity(p) {
  const arxiv = (p.id || "")
    .match(/^arxiv:(\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?$/i)?.[1]
    ?.toLowerCase();
  const doi = normalizedDoi(p.doi) || normalizedDoi(p.id) || (arxiv ? "10.48550/arxiv." + arxiv : "");
  const sourceId = p.sourceId || (p.id?.startsWith("pmc:") ? p.id : "");
  return { doi, sourceId, arxiv };
}
export function combine(batches) {
  const entries = batches
    .flatMap((batch) => batch || [])
    .filter((p) => p?.title)
    .map((p) => ({ p, ...paperIdentity(p) }));
  const bySource = new Map(),
    groups = new Map();
  for (const { sourceId, doi } of entries) {
    if (!sourceId || !doi) continue;
    if (!bySource.has(sourceId)) bySource.set(sourceId, new Set());
    bySource.get(sourceId).add(doi);
  }
  for (const { p, sourceId, doi } of entries) {
    const candidates = bySource.get(sourceId);
    const identity = doi || (candidates?.size === 1 ? [...candidates][0] : "");
    const key = identity ? "doi:" + identity : sourceId || recordKey(p);
    const other = groups.get(key);
    if (other) {
      other.pdfs = unique([...other.pdfs, ...(p.pdfs || [])]);
      if (!other.abstract) other.abstract = p.abstract;
    } else {
      // Retain longstanding arXiv UI keys for bookmarks and page references.
      const archiveId = identity.startsWith("10.48550/arxiv.") ? identifiers(identity).ax : "";
      const id = archiveId ? "arxiv:" + archiveId : key;
      groups.set(key, { ...p, id, doi: identity, pdfs: unique(p.pdfs || []), catalogVersion });
    }
  }
  return [...groups.values()];
}

export function readableBookmark(p) {
  if (p.catalogVersion === catalogVersion) return p;
  // Earlier releases could attach another paper's DOI, abstract and PDFs by title.
  const { doi, arxiv } = paperIdentity({ ...p, doi: "" });
  return { ...p, doi, abstract: "", pdfs: arxiv ? ["https://arxiv.org/pdf/" + arxiv] : [] };
}
export async function findOtherPdfs(paper, signal) {
  if (!paper.doi || paper.source === "arXiv") return [];
  const work = await json(
    "https://api.openalex.org/works/https://doi.org/" +
      paper.doi +
      "?select=best_oa_location,locations",
    signal,
  );
  const urls = [];
  for (const loc of [work.best_oa_location, ...(work.locations || [])]) {
    if (!loc?.is_oa) continue;
    if (loc.pdf_url) urls.push(asPdf(loc.pdf_url));
    const ax = loc.landing_page_url?.match(/^https?:\/\/arxiv\.org\/abs\/(.+)$/i);
    if (ax) urls.push("https://arxiv.org/pdf/" + ax[1]);
  }
  return unique(urls);
}
