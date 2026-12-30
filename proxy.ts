import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";

const STAFF_USERNAME = "staff";
const CHALLENGE = 'Basic realm="Support Desk", charset="UTF-8"';
const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

// Compare fixed-length hashes so every attempt takes the same time.
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

function readCredentials(
  header: string | null,
): { username: string; password: string } | null {
  if (!header) {
    return null;
  }

  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(header.trim());
  if (!match) {
    return null;
  }

  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator === -1) {
    return null;
  }

  return {
    username: decoded.slice(0, separator),
    password: decoded.slice(separator + 1),
  };
}

function deny(
  request: NextRequest,
  status: 401 | 503,
  message: string,
): NextResponse {
  const headers: Record<string, string> = { ...NO_STORE_HEADERS };
  if (status === 401) {
    // This header makes the browser show its own login popup.
    headers["WWW-Authenticate"] = CHALLENGE;
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: message }, { status, headers });
  }

  return new NextResponse(message, { status, headers });
}

export function proxy(request: NextRequest) {
  const staffPassword = process.env.STAFF_PASSWORD;

  // Fail closed: if no password is configured, nobody is let in.
  if (!staffPassword || staffPassword.trim() === "") {
    return deny(request, 503, "Staff password is not configured.");
  }

  const credentials = readCredentials(request.headers.get("authorization"));
  if (!credentials) {
    return deny(request, 401, "Authentication required.");
  }

  const userMatches = safeEqual(credentials.username, STAFF_USERNAME);
  const passwordMatches = safeEqual(credentials.password, staffPassword);

  if (!userMatches || !passwordMatches) {
    return deny(request, 401, "Authentication required.");
  }

  return NextResponse.next();
}

export const config = {
  // Every page and every /api route needs the password.
  // Next.js internal assets stay open so the design (CSS/JS/images) still loads.
  matcher: ["/((?!_next/|favicon.ico).*)"],
};
