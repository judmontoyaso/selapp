"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { noteCitations } from "@/lib/verse-extract";
import { BIBLE_VERSIONS, parseReferenceToUSFM, readingUrl } from "@/lib/youversion";

export interface PassageData {
  reference: string;
  text?: string;
  notes?: string[];
  copyright?: string;
  provider?: string;
  reading_url?: string;
  external_url?: string;
  version?: string;
  abbreviation?: string;
}

export function PassageBody({ value }: {value: PassageData}) {
  const url = value.reading_url || value.external_url;
  const biblica = value.version === "nvi" || value.abbreviation === "NVI";
  return <div className="space-y-2">
    {value.text && <p className="whitespace-pre-line font-serif text-lg leading-relaxed">{value.text}</p>}
    {!!value.notes?.length && <details className="text-sm">
      <summary className="cursor-pointer">Notas al pie ({value.notes.length})</summary>
      {value.notes.map((note,i) => <p key={i} className="mt-2">{note}</p>)}
    </details>}
    {value.text && <div className="text-xs leading-relaxed opacity-80">
      {value.copyright} {biblica && <a href="https://www.biblica.com/" className="underline" target="_blank" rel="noreferrer">Biblica</a>}
    </div>}
    {url?.startsWith("https://www.bible.com/es/bible/") &&
      <a className="inline-block py-1 text-sm underline underline-offset-4" href={url} target="_blank" rel="noreferrer">Abrir en Bible.com ↗</a>}
  </div>;
}

// Se consulta solo la cita, cuando la tarjeta está a la vista.
export function Citation({ reference, version, compact=false }: {reference:string;version:string;compact?:boolean}) {
  const root = useRef<HTMLDivElement>(null);
  const [data,setData] = useState<PassageData>();
  const [retry,setRetry] = useState(0);
  const [failed,setFailed] = useState(false);
  const bible = BIBLE_VERSIONS[version];
  const usfm = parseReferenceToUSFM(reference);
  useEffect(() => {
    setData(undefined);
    setFailed(false);
    const node = root.current;
    if (!node || !bible || !usfm) return;
    const controller = new AbortController();
    async function load() {
      try {
        const params = new URLSearchParams({q:reference,version});
        const res = await fetch("/api/versiculos/buscar?" + params, {cache:"no-store", signal:controller.signal});
        if (!res.ok) throw Error();
        const body = await res.json();
        if (body.usfm !== usfm || body.bible_id !== bible.id) throw Error();
        if (!controller.signal.aborted) setData(body);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    if (typeof IntersectionObserver === "undefined") { void load(); return () => controller.abort(); }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { observer.disconnect(); void load(); }
    });
    observer.observe(node);
    return () => {controller.abort(); observer.disconnect();};
  },[reference,version,bible,usfm,retry]);
  if (!bible || !usfm) return null;
  return <div ref={root} className={compact ? "mb-3" : "mt-3 space-y-2 rounded-r-xl border-l-2 border-selapp-accent bg-selapp-accent/10 px-4 py-3"}>
    {!compact && <strong className="block text-sm">{reference} · {bible.abbreviation}</strong>}
    {data ? <PassageBody value={data}/> : failed ?
      <a className="underline" target="_blank" rel="noreferrer" href={readingUrl(usfm,bible)}>Abrir en Bible.com ↗</a> :
      <span className="text-sm opacity-70">Consultando cita…</span>}
    {(failed || (data && !data.text && version !== "ntv")) &&
      <button type="button" className="ml-2 text-xs underline" onClick={()=>setRetry(n=>n+1)}>Reintentar</button>}
  </div>;
}

export function NoteCitations({html}:{html:string}) {
  const items = useMemo(()=>noteCitations(html),[html]);
  const [all,setAll] = useState(false);
  return <>{items.slice(0,all ? items.length : 2).map(item=>
    <Citation key={item.reference+item.version} {...item}/>)}
    {items.length>2 && <button type="button" className="mt-2 text-sm underline" onClick={()=>setAll(!all)}>
      {all ? "Ver menos" : "Ver más citas ("+(items.length-2)+")"}
    </button>}
  </>;
}
