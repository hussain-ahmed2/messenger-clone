import { authClient } from "@/lib/auth-client";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
    const sessionResponse = await authClient.getSession({
        fetchOptions: {
            headers: {
                cookie: request.headers.get("cookie") || "",
            },
        },
    });
    
    const session = sessionResponse?.data;
    const isAuthPage = request.nextUrl.pathname.startsWith("/login") || 
                       request.nextUrl.pathname.startsWith("/register");

    if (!session) {
        if (!isAuthPage && request.nextUrl.pathname !== "/") {
            return NextResponse.redirect(new URL("/login", request.url));
        }
    } else {
        if (isAuthPage) {
            return NextResponse.redirect(new URL("/", request.url));
        }
    }

    return NextResponse.next();
}

export default proxy;

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
