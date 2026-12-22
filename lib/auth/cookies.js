import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "sai_session";

// Production: sameSite "none" + secure so the SAI Android app
// (Capacitor origin https://localhost) can send the session cookie
// cross-origin with credentials. SameSite=None requires Secure, so
// local http development keeps "lax" — web login works in both.
const IS_PRODUCTION = process.env.NODE_ENV === "production";

const COOKIE_OPTIONS = {
  httpOnly: true,

  secure: IS_PRODUCTION,

  sameSite: IS_PRODUCTION ? "none" : "lax",

  path: "/",
};

export async function setSessionCookie(token) {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    ...COOKIE_OPTIONS,

    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getSessionCookie() {
  const cookieStore = await cookies();

  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  // Expire with the same attributes it was set with, otherwise
  // browsers/WebViews may keep the SameSite=None cookie around.
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...COOKIE_OPTIONS,

    maxAge: 0,
  });
}
