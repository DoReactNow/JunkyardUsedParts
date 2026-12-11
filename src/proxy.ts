import { NextResponse, type NextRequest } from "next/server";

// Passes the request path to the root layout (header x-pathname), so it can leave the Google tag off /admin.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // pages only: skip API routes, Next's own files and static assets
  matcher: ["/((?!api|_next/|img/|brand/|uploads/|favicon|icon|apple-icon|robots\\.txt|sitemap).*)"],
};
