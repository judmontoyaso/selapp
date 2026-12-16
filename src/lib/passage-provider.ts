import { DomUtils, parseDocument } from "htmlparser2";
import { BibleVersion, NVI_CREDIT, readingUrl, validCode } from "./youversion";

export type Passage = { text: string; notes: string[]; copyright?: string; publisher?: string };
export interface PassageProvider {
  id: string;
  supports(version: BibleVersion): boolean;
  load(version: BibleVersion, usfm: string): Promise<Passage | null>;
}

// El servidor no recibe el contenido de la nota para buscar un pasaje.
export function parsePassage(html: string) {
  const doc = parseDocument(html);
  const notes: string[] = [];
  const tags = DomUtils.findAll(el => /(^|\s)(yv-n|yv-vlbl)(\s|$)/.test(el.attribs.class || ""), doc.children);
  for (const tag of tags) {
    if (tag.attribs.class.split(/\s+/).includes("yv-n")) notes.push(DomUtils.textContent(tag).trim());
    DomUtils.removeElement(tag);
  }
  const blocks = DomUtils.findAll(el => el.name === "div" && !el.children.some(c => "name" in c && c.name === "div"),doc.children);
  const text = blocks.length ? blocks.map(b => DomUtils.textContent(b).trim()).join("\n") : DomUtils.textContent(doc).trim();
  return { text: text.trim(), notes: notes.filter(Boolean) };
}

const credits: Record<string, string> = {
  nvi: NVI_CREDIT,
  lbla: "1986, 1995, 1997 by The Lockman Foundation",
  nbla: "1986, 1995, 1997, 2005 by The Lockman Foundation",
};

const youVersion: PassageProvider = {
  id: "youversion",
  supports: v => ["nvi","lbla","nbla","rva"].includes(v.key),
  async load(version, usfm) {
    const key = process.env.YOUVERSION_API_KEY;
    if (!key) return null;
    const url = new URL("https://api.youversion.com/v1/bibles/" + version.id + "/passages/" + usfm);
    url.search = "format=html&include_notes=true&include_headings=false";
    const res = await fetch(url, {
      headers: { "X-YVP-App-Key": key }, redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.content !== "string") return null;
    const body = parsePassage(data.content);
    if (!body.text) return null;
    return { ...body, copyright: credits[version.key],
      publisher: version.key === "nvi" ? "https://www.biblica.com/" : undefined };
  },
};

const providers: Record<string, PassageProvider> = { youversion: youVersion };

export async function resolvePassage(bible: BibleVersion, usfm: string, reference: string, tema?: string,
  provider: PassageProvider | undefined = providers[process.env.SELAPP_BIBLE_PROVIDER || "youversion"]) {
  if (!validCode(usfm)) throw new Error("Referencia inválida");
  const url = readingUrl(usfm, bible);
  const metadata = { reference, usfm, tema, bible_id: bible.id, version: bible.key, abbreviation: bible.abbreviation,
    translation: bible.name, source: url, reading_url: url };
  const range = usfm.match(/\.(\d+)-(\d+)$/);
  if ((!range || Number(range[2]) - Number(range[1]) < 25) && provider?.supports?.(bible)) {
    try {
      const passage = await provider.load(bible, usfm);
      if (passage?.text) return { ...metadata, ...passage, provider: provider.id };
    } catch { /* Conservar la cita y su versión si el proveedor no responde. */ }
  }
  return { ...metadata, external_url: url, provider: "external" };
}
