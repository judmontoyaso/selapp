// Catálogo y referencias compartidos por los clientes. Sin claves de API.
// Docs: https://developers.youversion.com/api/bibles
// Versiones en español disponibles para esta API key (GET /v1/bibles?language_ranges[]=es*)

export interface BibleVersion {
  id: number;
  key: string;          // clave corta usada en la app y en la URL (?version=)
  abbreviation: string; // abreviatura mostrada en la UI
  name: string;
  available: boolean;   // false = requiere aprobación del publisher en YouVersion
}

export const BIBLE_VERSIONS: Record<string, BibleVersion> = {
  nvi:  { id: 128, key: "nvi",  abbreviation: "NVI",  name: "Nueva Versión Internacional", available: true },
  nbla: { id: 103, key: "nbla", abbreviation: "NBLA", name: "Nueva Biblia de las Américas", available: true },
  lbla: { id: 89,  key: "lbla", abbreviation: "LBLA", name: "La Biblia de las Américas", available: true },
  rva:  { id: 147, key: "rva",  abbreviation: "RVA",  name: "Reina-Valera Antigua", available: true },
  // NTV se abre en Bible.com.
  ntv:  { id: 127, key: "ntv",  abbreviation: "NTV",  name: "Nueva Traducción Viviente", available: true },
};

export const DEFAULT_VERSION = "nvi";

/** Resuelve una clave de versión (?version=) a una versión disponible; NVI por defecto. */
export function resolveVersion(key?: string | null): BibleVersion {
  const v = key && Object.prototype.hasOwnProperty.call(BIBLE_VERSIONS, key.toLowerCase()) ? BIBLE_VERSIONS[key.toLowerCase()] : undefined;
  return v && v.available ? v : BIBLE_VERSIONS[DEFAULT_VERSION];
}

// Compatibilidad con código existente
export const NVI_BIBLE_ID = BIBLE_VERSIONS.nvi.id;
export const NVI_NAME = "Nueva Versión Internacional (NVI)";

export const NVI_CREDIT = "Santa Biblia, Nueva Versión Internacional® NVI® | © 1999, 2015, 2022 por Biblica, Inc. | Usado con permiso. Reservados todos los derechos en todo el mundo.";

export function readingUrl(usfm: string, bible: BibleVersion) {
  return "https://www.bible.com/es/bible/" + bible.id + "/" + encodeURIComponent(usfm) + "." + (bible.key === "rva" ? "RVES" : bible.abbreviation);
}

// ---------------------------------------------------------------------------
// Spanish book name → USFM 3-letter code
// Covers all 66 canonical books + common abbreviations used in Spanish
// ---------------------------------------------------------------------------
export const BOOK_MAP: Record<string, string> = {
  // Pentateuco
  "génesis": "GEN", "genesis": "GEN", "gén": "GEN", "gen": "GEN",
  "éxodo": "EXO", "exodo": "EXO", "éx": "EXO", "ex": "EXO",
  "levítico": "LEV", "levitico": "LEV", "lev": "LEV",
  "números": "NUM", "numeros": "NUM", "núm": "NUM", "num": "NUM",
  "deuteronomio": "DEU", "deut": "DEU", "deu": "DEU",
  // Históricos
  "josué": "JOS", "josue": "JOS", "jos": "JOS",
  "jueces": "JDG", "jue": "JDG",
  "rut": "RUT", "rt": "RUT",
  "1 samuel": "1SA", "1samuel": "1SA", "1sa": "1SA", "1s": "1SA",
  "2 samuel": "2SA", "2samuel": "2SA", "2sa": "2SA", "2s": "2SA",
  "1 reyes": "1KI", "1reyes": "1KI", "1re": "1KI", "1r": "1KI",
  "2 reyes": "2KI", "2reyes": "2KI", "2re": "2KI", "2r": "2KI",
  "1 crónicas": "1CH", "1 cronicas": "1CH", "1crónicas": "1CH", "1cronicas": "1CH", "1cr": "1CH",
  "2 crónicas": "2CH", "2 cronicas": "2CH", "2crónicas": "2CH", "2cronicas": "2CH", "2cr": "2CH",
  "esdras": "EZR", "esd": "EZR",
  "nehemías": "NEH", "nehemias": "NEH", "neh": "NEH",
  "ester": "EST", "est": "EST",
  // Poéticos
  "job": "JOB",
  "salmos": "PSA", "salmo": "PSA", "sal": "PSA", "ps": "PSA", "psa": "PSA",
  "proverbios": "PRO", "prov": "PRO", "pro": "PRO", "pr": "PRO",
  "eclesiastés": "ECC", "eclesiastes": "ECC", "ecl": "ECC",
  "cantares": "SNG", "cantardeloscantares": "SNG", "cantar": "SNG", "cnt": "SNG",
  // Profetas mayores
  "isaías": "ISA", "isaias": "ISA", "is": "ISA", "isa": "ISA",
  "jeremías": "JER", "jeremias": "JER", "jer": "JER",
  "lamentaciones": "LAM", "lam": "LAM",
  "ezequiel": "EZK", "eze": "EZK", "ez": "EZK",
  "daniel": "DAN", "dan": "DAN", "dn": "DAN",
  // Profetas menores
  "oseas": "HOS", "os": "HOS",
  "joel": "JOL", "jl": "JOL",
  "amós": "AMO", "amos": "AMO", "am": "AMO",
  "abdías": "OBA", "abdias": "OBA", "abd": "OBA",
  "jonás": "JON", "jonas": "JON", "jon": "JON",
  "miqueas": "MIC", "miq": "MIC", "mic": "MIC",
  "nahúm": "NAM", "nahum": "NAM", "nah": "NAM",
  "habacuc": "HAB", "hab": "HAB",
  "sofonías": "ZEP", "sofonias": "ZEP", "sof": "ZEP",
  "hageo": "HAG", "hag": "HAG",
  "zacarías": "ZEC", "zacarias": "ZEC", "zac": "ZEC",
  "malaquías": "MAL", "malaquias": "MAL", "mal": "MAL",
  // Evangelios
  "mateo": "MAT", "mt": "MAT", "mat": "MAT",
  "marcos": "MRK", "mr": "MRK", "mc": "MRK", "mrk": "MRK",
  "lucas": "LUK", "lc": "LUK", "luk": "LUK",
  "juan": "JHN", "jn": "JHN", "jhn": "JHN",
  // Hechos y epístolas
  "hechos": "ACT", "act": "ACT", "hch": "ACT",
  "romanos": "ROM", "rom": "ROM", "ro": "ROM",
  "1 corintios": "1CO", "1corintios": "1CO", "1co": "1CO", "1cor": "1CO",
  "2 corintios": "2CO", "2corintios": "2CO", "2co": "2CO", "2cor": "2CO",
  "gálatas": "GAL", "galatas": "GAL", "gal": "GAL",
  "efesios": "EPH", "ef": "EPH", "efe": "EPH", "eph": "EPH",
  "filipenses": "PHP", "fil": "PHP", "php": "PHP",
  "colosenses": "COL", "col": "COL",
  "1 tesalonicenses": "1TH", "1tesalonicenses": "1TH", "1ts": "1TH", "1tes": "1TH",
  "2 tesalonicenses": "2TH", "2tesalonicenses": "2TH", "2ts": "2TH", "2tes": "2TH",
  "1 timoteo": "1TI", "1timoteo": "1TI", "1ti": "1TI", "1tm": "1TI",
  "2 timoteo": "2TI", "2timoteo": "2TI", "2ti": "2TI", "2tm": "2TI",
  "tito": "TIT", "tit": "TIT",
  "filemón": "PHM", "filemon": "PHM", "flm": "PHM",
  "hebreos": "HEB", "heb": "HEB",
  "santiago": "JAS", "stg": "JAS", "jas": "JAS",
  "1 pedro": "1PE", "1pedro": "1PE", "1pe": "1PE", "1p": "1PE",
  "2 pedro": "2PE", "2pedro": "2PE", "2pe": "2PE", "2p": "2PE",
  "1 juan": "1JN", "1juan": "1JN", "1jn": "1JN", "1jn.": "1JN",
  "2 juan": "2JN", "2juan": "2JN", "2jn": "2JN",
  "3 juan": "3JN", "3juan": "3JN", "3jn": "3JN",
  "judas": "JUD", "jud": "JUD",
  "apocalipsis": "REV", "ap": "REV", "apo": "REV", "rev": "REV",
};

/**
 * Convert a Spanish Bible reference to USFM passage id.
 * Supports:
 *  - "Juan 3:16"       → "JHN.3.16"
 *  - "Salmos 23:1-3"   → "PSA.23.1-3"
 *  - "Génesis 1"       → "GEN.1"
 *  - "Salmo 23"        → "PSA.23"
 *  - "1 Juan 3:16"     → "1JN.3.16"
 *
 * Returns null if the reference cannot be parsed.
 */
export function parseReferenceToUSFM(reference: string): string | null {
  // Normalize: remove extra spaces, lowercase
  if (typeof reference !== "string" || reference.length > 90) return null;
  const normalized = reference.trim().toLowerCase().replace(/\s+/g, " ")
    .replace(/\s*:\s*/g, ":").replace(/\s*[-–]\s*/g, "-");

  // Match pattern: (optional number prefix) book_name chapter(:verse(-endverse)?)?
  // e.g. "1 juan 3:16", "salmos 23:1-3", "génesis 1"
  const match = normalized.match(
    /^(\d\s)?([a-záéíóúüñ]+(?:\s[a-záéíóúüñ]+)*)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/
  );

  if (!match) return null;

  const [, numPrefix, bookName, chapter, startVerse, endVerse] = match;

  // Build the lookup key
  const bookKey = numPrefix
    ? `${numPrefix.trim()} ${bookName}`.replace(/\s+/g, " ")
    : bookName;

  const usfmCode = Object.prototype.hasOwnProperty.call(BOOK_MAP, bookKey) ? BOOK_MAP[bookKey] : undefined;
  if (!usfmCode || !Number(chapter) || Number(chapter) > 150 || chapter.startsWith("0")) return null;
  if (startVerse && (startVerse.startsWith("0") || Number(startVerse) > 176)) return null;
  if (endVerse && (endVerse.startsWith("0") || Number(endVerse) < Number(startVerse) || Number(endVerse) > 176)) return null;

  if (startVerse) {
    if (endVerse) {
      return `${usfmCode}.${chapter}.${startVerse}-${endVerse}`;
    }
    return `${usfmCode}.${chapter}.${startVerse}`;
  }

  return `${usfmCode}.${chapter}`;
}

// Las notas se conservan tal como se escribieron, sin añadir copias del proveedor.
export async function autoLinkBibleVerses(content: string): Promise<string> {
  return content;
}

export function versionById(id: number) {
  return Object.values(BIBLE_VERSIONS).find(v => v.id === id);
}

export function validCode(code: string) {
  const parts = /^([A-Z1-3]{3})\.([1-9]\d{0,2})(?:\.([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?)?$/.exec(code);
  return !!parts && Object.values(BOOK_MAP).includes(parts[1]) && +parts[2] <= 150 &&
    (!parts[3] || +parts[3] <= 176) && (!parts[4] || (+parts[4] >= +parts[3] && +parts[4] <= 176));
}

export function favoriteLink(usfm: string, id: number) {
  const version = versionById(id);
  return version && validCode(usfm) ? readingUrl(usfm, version) : "";
}
