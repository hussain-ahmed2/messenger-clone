"use client";

import { Search, Edit, LogOut, Settings, User as UserIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserSearchDialog } from "./user-search-dialog";
import { FriendRequestsDialog } from "./friend-requests-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import { useEffect } from "react";
import { socket } from "@/lib/socket";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar";
import { toast } from "sonner";

interface ChatSidebarProps {
  session: any;
}

export function ChatSidebar({ session }: ChatSidebarProps) {
  const queryClient = useQueryClient();
  const {
    activeConversationId,
    setActiveConversationId,
    unreadCounts,
    incrementUnread,
    onlineUsers,
    typingStatus,
  } = useChatStore();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const { data: conversations = [], isLoading: loadingConvs } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiFetch("/conversation"),
  });

  const { data: friends = [] } = useQuery({
    queryKey: ["friends"],
    queryFn: () => apiFetch("/friendship/friends"),
  });

  // Keep the store's conversations in sync with React Query data
  const { setConversations } = useChatStore();
  useEffect(() => {
    setConversations(conversations);
  }, [conversations, setConversations]);

  // ─── Socket listeners for real-time updates ───
  useEffect(() => {
    // Update conversation list when a new message arrives
    const handleNewMessage = (message: any) => {
      // Update the conversation preview with the latest message
      queryClient.setQueryData(["conversations"], (old: any[] = []) => {
        const updated = (old || []).map((conv: any) => {
          if (conv.id === message.conversationId) {
            return {
              ...conv,
              messages: [message],
              lastMessageAt: message.createdAt,
            };
          }
          return conv;
        });
        return [...updated].sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime(),
        );
      });

      // Increment unread count if NOT the active conversation and NOT from me
      const currentActive = useChatStore.getState().activeConversationId;
      if (
        message.conversationId !== currentActive &&
        message.senderId !== session?.user?.id
      ) {
        incrementUnread(message.conversationId);
      }
    };

    // When a friend request is accepted, refresh friends + conversations
    const handleFriendAccepted = (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
      toast.success(`${data.friend?.name || "Someone"} is now your friend!`);
    };

    // When a new conversation is created (e.g. by the other user)
    const handleNewConversation = () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

    socket.on("new_message", handleNewMessage);
    socket.on("friend_request_accepted", handleFriendAccepted);
    socket.on("new_conversation", handleNewConversation);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("friend_request_accepted", handleFriendAccepted);
      socket.off("new_conversation", handleNewConversation);
    };
  }, [queryClient, session?.user?.id, incrementUnread]);

  const handleStartConversation = async (friendId: string) => {
    try {
      const conversation = await apiFetch("/conversation/private", {
        method: "POST",
        body: JSON.stringify({ partnerId: friendId }),
      });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setActiveConversationId(conversation.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to start conversation");
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-background">
      <SidebarHeader
        className={cn(
          "p-4 pb-2 shrink-0 border-b border-border/5",
          isCollapsed && "p-2 items-center",
        )}
      >
        {/* Title + Actions row */}
        <div
          className={cn(
            "flex items-center justify-between mb-4",
            isCollapsed && "flex-col gap-2 mb-2",
          )}
        >
          {!isCollapsed && (
            <h1 className="text-xl font-bold tracking-tight">Chats</h1>
          )}

          <div
            className={cn("flex items-center gap-1", isCollapsed && "flex-col")}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full h-9 w-9 p-0 overflow-hidden hover:bg-muted/50"
                >
                  <Avatar className="h-full w-full">
                    <AvatarFallback className="bg-primary/20 text-primary">
                      <UserIcon className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-56 rounded-xl border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl"
              >
                <DropdownMenuItem className="gap-2 focus:bg-primary/10 cursor-pointer py-3 rounded-lg">
                  <UserIcon className="h-4 w-4" />
                  <span>Profile</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2 focus:bg-primary/10 cursor-pointer py-3 rounded-lg">
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-border/50" />
                <DropdownMenuItem
                  className="gap-2 text-destructive focus:bg-destructive/10 cursor-pointer py-3 rounded-lg"
                  onClick={async () => {
                    await signOut();
                    window.location.reload();
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <FriendRequestsDialog />
            <UserSearchDialog>
              <Button
                size="icon"
                variant="ghost"
                className="rounded-full bg-muted/50 h-9 w-9 hover:bg-muted"
              >
                <Edit className="h-4 w-4" />
              </Button>
            </UserSearchDialog>
          </div>
        </div>

        {!isCollapsed && (
          <>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search Messenger"
                className="rounded-full bg-muted/50 pl-9 border-none focus-visible:ring-1 focus-visible:ring-primary/20 h-9"
              />
            </div>

            {friends.length > 0 && (
              <div className="w-full whitespace-nowrap pb-2 overflow-x-auto custom-scrollbar no-scrollbar-y">
                <div className="flex gap-4">
                  {friends.map((friend: any) => {
                    const isOnline = onlineUsers.has(friend.id);
                    return (
                      <div
                        key={friend.id}
                        className="flex flex-col items-center gap-1 min-w-[64px] cursor-pointer group"
                        onClick={() => handleStartConversation(friend.id)}
                      >
                        <div className="relative">
                          <Avatar className="h-12 w-12 border-2 border-background transition-transform group-hover:scale-105">
                            <AvatarImage src={friend.image} />
                            <AvatarFallback>{friend.name[0]}</AvatarFallback>
                          </Avatar>
                          {isOnline && (
                            <div className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-background bg-green-500" />
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground truncate w-full text-center">
                          {friend.name.split(" ")[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </SidebarHeader>

      <SidebarContent className="flex-1 px-2 overflow-y-auto no-scrollbar pt-2">
        {loadingConvs ? (
          <div className="space-y-3 p-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 animate-pulse"
              >
                <div className="h-14 w-14 rounded-full bg-muted shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-28 bg-muted rounded" />
                  <div className="h-3 w-40 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="text-center py-12 px-4">
            <p className="text-sm text-muted-foreground">
              {isCollapsed
                ? ""
                : "No conversations yet. Start chatting with a friend!"}
            </p>
          </div>
        ) : (
          <SidebarMenu className="gap-1 pb-4">
            {conversations.map((chat: any) => {
              const displayPartner =
                chat.type === "PRIVATE"
                  ? chat.members.find(
                      (m: any) => m.userId !== session?.user?.id,
                    )?.user
                  : null;
              const displayName = chat.name || displayPartner?.name || "Chat";
              const displayImage = chat.image || displayPartner?.image;
              const unread = unreadCounts[chat.id] || 0;
              const isPartnerOnline =
                displayPartner && onlineUsers.has(displayPartner.id);
              const isTyping = typingStatus[chat.id];

              return (
                <SidebarMenuItem key={chat.id}>
                  <SidebarMenuButton
                    size="lg"
                    isActive={activeConversationId === chat.id}
                    onClick={() => setActiveConversationId(chat.id)}
                    className={cn(
                      "h-auto rounded-xl transition-all hover:bg-muted/50",
                      activeConversationId === chat.id && "bg-muted shadow-sm",
                      isCollapsed
                        ? "p-0 justify-center h-10 w-10 mx-auto"
                        : "p-3",
                    )}
                    tooltip={displayName}
                  >
                    <div className="relative shrink-0 flex items-center justify-center">
                      <Avatar
                        className={cn(
                          "transition-all duration-300 shadow-sm",
                          isCollapsed ? "h-8 w-8" : "h-12 w-12",
                        )}
                      >
                        <AvatarImage
                          src={displayImage}
                          className="object-cover"
                        />
                        <AvatarFallback className="bg-muted">
                          {displayName[0]}
                        </AvatarFallback>
                      </Avatar>
                      {isPartnerOnline && (
                        <div
                          className={cn(
                            "absolute rounded-full border-2 border-background bg-green-500 shadow-sm",
                            isCollapsed
                              ? "bottom-0.5 right-0.5 h-2.5 w-2.5"
                              : "bottom-1 right-1 h-3.5 w-3.5",
                          )}
                        />
                      )}
                      {/* Unread badge on avatar (collapsed mode) */}
                      {isCollapsed && unread > 0 && (
                        <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center border-2 border-background animate-in zoom-in-50">
                          {unread > 9 ? "9+" : unread}
                        </span>
                      )}
                    </div>

                    {!isCollapsed && (
                      <div className="flex-1 min-w-0 ml-3 text-left">
                        <div className="flex items-center justify-between gap-1">
                          <p
                            className={cn(
                              "truncate text-[15px]",
                              unread > 0 ? "font-bold" : "font-semibold",
                            )}
                          >
                            {displayName}
                          </p>
                          <span
                            className={cn(
                              "text-[11px] whitespace-nowrap",
                              unread > 0
                                ? "text-primary font-semibold"
                                : "text-muted-foreground",
                            )}
                          >
                            {chat.messages?.[0]
                              ? new Date(
                                  chat.messages[0].createdAt,
                                ).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          {isTyping ? (
                            <p className="text-[13px] text-primary font-medium italic animate-pulse">
                              Typing...
                            </p>
                          ) : (
                            <p
                              className={cn(
                                "text-[13px] truncate leading-snug",
                                unread > 0
                                  ? "text-foreground font-medium"
                                  : "text-muted-foreground",
                              )}
                            >
                              {chat.messages?.[0]?.content || "No messages yet"}
                            </p>
                          )}
                          {unread > 0 && (
                            <span className="shrink-0 ml-1 h-5 min-w-[20px] px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">
                              {unread > 99 ? "99+" : unread}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        )}
      </SidebarContent>
    </div>
  );
}
