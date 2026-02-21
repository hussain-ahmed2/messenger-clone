"use client";

import { ChatSidebar } from "@/components/chat/sidebar";
import { ChatArea } from "@/components/chat/chat-area";
import { FriendSuggestions } from "@/components/chat/friend-suggestions";
import { useChatStore } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { socket, connectSocket, disconnectSocket } from "@/lib/socket";
import { CallOverlay } from "@/components/chat/call-overlay";
import {
  Sidebar,
  SidebarContent,
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

export function MessengerShell() {
  const {
    showSuggestions,
    setOnlineUsers,
    addUserOnline,
    removeUserOffline,
    setCall,
    setTyping,
  } = useChatStore();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<any>(null);

  // Centralized socket connection - runs once for the whole app
  useEffect(() => {
    const initSession = async () => {
      const res = await authClient.getSession();
      setSession(res.data);
      if (res.data?.user?.id) {
        connectSocket(res.data.user.id);
      }
    };
    initSession();

    return () => {
      disconnectSocket();
    };
  }, []);

  // Socket status listeners
  useEffect(() => {
    if (!session?.user?.id) return;

    socket.on("online_users", (users: string[]) => {
      setOnlineUsers(users);
    });

    socket.on(
      "user_status",
      ({
        userId,
        status,
      }: {
        userId: string;
        status: "online" | "offline";
      }) => {
        if (status === "online") {
          addUserOnline(userId);
        } else {
          removeUserOffline(userId);
        }
      },
    );

    const handleReconnect = () => {
      socket.emit("register_user", session.user.id);
    };

    socket.on("connect", handleReconnect);

    // Incoming call listener
    socket.on("incoming_call", ({ from, signal, type }) => {
      setCall({
        isIncoming: true,
        isOutgoing: false,
        active: false,
        partner: from,
        signal,
        type,
      });
    });

    // Typing listeners
    socket.on("typing", ({ conversationId }) => {
      setTyping(conversationId, true);
    });

    socket.on("stop_typing", ({ conversationId }) => {
      setTyping(conversationId, false);
    });

    socket.on("message_updated", () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    socket.on("message_deleted", () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    return () => {
      socket.off("online_users");
      socket.off("user_status");
      socket.off("connect", handleReconnect);
      socket.off("incoming_call");
      socket.off("typing");
      socket.off("stop_typing");
      socket.off("message_updated");
      socket.off("message_deleted");
    };
  }, [
    session?.user?.id,
    setOnlineUsers,
    addUserOnline,
    removeUserOffline,
    setCall,
    queryClient,
    setTyping,
  ]);

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar collapsible="icon" className="border-r">
          <ChatSidebar session={session} />
        </Sidebar>

        <SidebarInset className="flex-1 overflow-hidden h-full min-h-0">
          <ChatArea session={session} />
        </SidebarInset>

        <aside
          className={cn(
            "border-l bg-card transition-all duration-300 ease-in-out overflow-hidden flex flex-col shrink-0",
            showSuggestions ? "w-80" : "w-0 border-l-0",
          )}
        >
          <div className="w-80 h-full">
            <FriendSuggestions />
          </div>
        </aside>

        <CallOverlay session={session} />
      </div>
    </SidebarProvider>
  );
}
