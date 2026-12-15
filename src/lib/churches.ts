export type Church = {
  name: string;
  preachers: string[];
  preferred: string | null;
  isDefault: boolean;
};
export type Change = {
  action: "church" | "preacher" | "defaultChurch" | "defaultPreacher";
  church: string;
  preacher?: string;
};
export function cleanLabel(value: unknown) {
  if (typeof value !== "string") return "";
  const clean = value.normalize("NFC").trim().replace(/\s+/g, " ");
  return clean.length <= 100 ? clean : "";
}
export const keyOf = (s: string) => cleanLabel(s).toLocaleLowerCase("es");
