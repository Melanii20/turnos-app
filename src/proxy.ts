import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/auth/jwt";

const PUBLIC_PREFIXES = [
  "/login",
  "/register",
  "/api/auth",
  "/api/health",
  "/api/services",
  "/api/staff",
  "/api/availability",
  "/_next",
  "/favicon",
  "/icon",
  "/apple-icon",
  "/opengraph-image",
  "/robots.txt",
  "/sitemap.xml",
];

function isPublic(pathname: string) {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(
    process.env.AUTH_COOKIE_NAME ?? "aurea_session",
  )?.value;
  const user = await verifySessionToken(token);

  // Rutas privadas: sin sesión válida → login con retorno.
  if (!isPublic(pathname) && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Área de administración: solo STAFF/ADMIN.
  if (pathname.startsWith("/admin") && user && user.role === "CLIENT") {
    return NextResponse.redirect(new URL("/dashboard?forbidden=1", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
