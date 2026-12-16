export const SITE_URL = "https://www.selapp.co";
export const SUPPORT_EMAIL = "ayuda@selapp.co";
export const SUPPORT_LINK = "mailto:" + SUPPORT_EMAIL;

export function publicOrigin() {
  return process.env.VERCEL_ENV === "production" ? SITE_URL : process.env.NEXTAUTH_URL || SITE_URL;
}

// Las instalaciones anteriores verifican que el enlace tenga el origen de su API.
export function shareOrigin(requestUrl: string) {
  const {origin} = new URL(requestUrl);
  if (origin === "https://selapp.vercel.app" || origin === SITE_URL) return origin;
  return publicOrigin();
}
