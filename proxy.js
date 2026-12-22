import { NextResponse } from "next/server";

// CORS for the SAI Android app only (16 Dec 2026).
//
// The Capacitor app runs on origin https://localhost (or
// capacitor://localhost) and calls this API cross-origin with
// credentials, so exactly those two origins get CORS headers.
// Every other origin — including the normal web version, which is
// same-origin — is passed through completely untouched. No wildcard:
// a wildcard with credentials would let any website ride a signed-in
// shop owner's session.
const APP_ORIGINS = new Set(["https://localhost", "capacitor://localhost"]);

export function proxy(request) {
  const origin = request.headers.get("origin");

  if (!origin || !APP_ORIGINS.has(origin)) {
    return NextResponse.next();
  }

  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      },
    });
  }

  const response = NextResponse.next();
  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Credentials", "true");
  response.headers.set("Vary", "Origin");
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
