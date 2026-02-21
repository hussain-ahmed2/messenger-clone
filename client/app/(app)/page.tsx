import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { headers } from "next/headers";
import { MessengerShell } from "@/components/chat/messenger-shell";

export default async function Page() {
  const sessionResponse = await authClient.getSession({
    fetchOptions: {
      headers: await headers(),
    },
  });

  const session = sessionResponse?.data;

  if (!session) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-6 p-4 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Messenger Clone
        </h1>
        <p className="max-w-[600px] text-muted-foreground sm:text-xl">
          A premium real-time communication platform built with WebRTC and
          Better-Auth.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button asChild size="lg">
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/register">Create Account</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <MessengerShell />;
}
