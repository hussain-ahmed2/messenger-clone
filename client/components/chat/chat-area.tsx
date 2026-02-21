"use client";

import {
  Phone,
  Video,
  Info,
  PlusCircle,
  Image as ImageIcon,
  Sticker,
  FileText,
  Smile,
  ThumbsUp,
  Send,
  MessageSquare,
  Users,
  MoreVertical,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { useChatStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import { socket } from "@/lib/socket";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SidebarTrigger } from "@/components/ui/sidebar";

interface ChatAreaProps {
  session: any;
}

export function ChatArea({ session }: ChatAreaProps) {
  const queryClient = useQueryClient();
  const {
    activeConversationId,
    conversations,
    showSuggestions,
    setShowSuggestions,
    onlineUsers,
    setCall,
  } = useChatStore();
  const [newMessage, setNewMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const viewportRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { data: messages = [], isLoading: loadingMessages } = useQuery({
    queryKey: ["messages", activeConversationId],
    queryFn: () => apiFetch(`/message/${activeConversationId}`),
    enabled: !!activeConversationId,
  });

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch("/message", {
        method: "POST",
        body: JSON.stringify({
          conversationId: activeConversationId,
          content,
        }),
      }),
    onSuccess: (sentMessage) => {
      queryClient.setQueryData(
        ["messages", activeConversationId],
        (old: any[] = []) => {
          if (old.find((m: any) => m.id === sentMessage.id)) return old;
          return [...old, sentMessage];
        },
      );
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const editMessageMutation = useMutation({
    mutationFn: ({
      messageId,
      content,
    }: {
      messageId: string;
      content: string;
    }) =>
      apiFetch(`/message/${messageId}`, {
        method: "PATCH",
        body: JSON.stringify({ content }),
      }),
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (messageId: string) =>
      apiFetch(`/message/${messageId}`, {
        method: "DELETE",
      }),
  });

  const reactMutation = useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      apiFetch(`/message/${messageId}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      }),
  });

  const unreactMutation = useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      apiFetch(`/message/${messageId}/react/${encodeURIComponent(emoji)}`, {
        method: "DELETE",
      }),
  });

  // ─── Socket listeners for this conversation ───
  useEffect(() => {
    if (!activeConversationId) return;

    socket.emit("join_conversation", activeConversationId);

    const handleNewMessage = (message: any) => {
      if (message.conversationId === activeConversationId) {
        queryClient.setQueryData(
          ["messages", activeConversationId],
          (old: any[] = []) => {
            if (old.find((m: any) => m.id === message.id)) return old;
            return [...old, message];
          },
        );
      }
      setPartnerTyping(false);
    };

    const handleTyping = (data: any) => {
      if (
        data.userId !== session?.user?.id &&
        data.conversationId === activeConversationId
      ) {
        setPartnerTyping(true);
      }
    };

    const handleStopTyping = (data: any) => {
      if (
        data.userId !== session?.user?.id &&
        data.conversationId === activeConversationId
      ) {
        setPartnerTyping(false);
      }
    };

    const handleMessageUpdated = (updatedMessage: any) => {
      queryClient.setQueryData(
        ["messages", activeConversationId],
        (old: any) => {
          if (!old) return [];
          return old.map((m: any) =>
            m.id === updatedMessage.id ? updatedMessage : m,
          );
        },
      );
    };

    const handleMessageDeleted = ({ messageId }: { messageId: string }) => {
      queryClient.setQueryData(
        ["messages", activeConversationId],
        (old: any) => {
          if (!old) return [];
          return old.map((m: any) =>
            m.id === messageId
              ? {
                  ...m,
                  content: "This message was deleted",
                  isDeleted: true,
                  fileUrl: null,
                  fileType: null,
                }
              : m,
          );
        },
      );
    };

    socket.on("new_message", handleNewMessage);
    socket.on("typing", handleTyping);
    socket.on("stop_typing", handleStopTyping);
    socket.on("message_updated", handleMessageUpdated);
    socket.on("message_deleted", handleMessageDeleted);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("typing", handleTyping);
      socket.off("stop_typing", handleStopTyping);
      socket.off("message_updated", handleMessageUpdated);
      socket.off("message_deleted", handleMessageDeleted);
    };
  }, [activeConversationId, session?.user?.id, queryClient]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (viewportRef.current) {
      viewportRef.current.scrollTo({
        top: viewportRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, partnerTyping]);

  const handleTypingIndicator = () => {
    if (!socket.connected || !activeConversationId) return;

    if (!isTyping) {
      setIsTyping(true);
      socket.emit("typing", {
        conversationId: activeConversationId,
        userId: session?.user?.id,
      });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop_typing", {
        conversationId: activeConversationId,
        userId: session?.user?.id,
      });
      setIsTyping(false);
    }, 3000);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !activeConversationId) return;

    const content = newMessage;
    setNewMessage("");

    if (isTyping) {
      socket.emit("stop_typing", {
        conversationId: activeConversationId,
        userId: session?.user?.id,
      });
      setIsTyping(false);
    }

    sendMessageMutation.mutate(content);
  };

  const handleSaveEdit = async () => {
    if (!editingMessageId || !editContent.trim()) return;
    editMessageMutation.mutate({
      messageId: editingMessageId,
      content: editContent,
    });
    setEditingMessageId(null);
    setEditContent("");
  };

  const handleLike = () => {
    if (!activeConversationId) return;
    if (isTyping) {
      socket.emit("stop_typing", {
        conversationId: activeConversationId,
        userId: session?.user?.id,
      });
      setIsTyping(false);
    }
    sendMessageMutation.mutate("👍");
  };

  const handleToggleReaction = (
    messageId: string,
    emoji: string,
    hasReacted: boolean,
  ) => {
    if (hasReacted) {
      unreactMutation.mutate({ messageId, emoji });
    } else {
      reactMutation.mutate({ messageId, emoji });
    }
  };

  const commonEmojis = ["❤️", "😂", "😮", "😢", "😡", "👍"];

  const handleInitiateCall = (type: "audio" | "video") => {
    if (!partner) return;
    setCall({
      isIncoming: false,
      isOutgoing: true,
      active: false,
      partner,
      type,
    });
  };

  // ─── Empty state ───
  if (!activeConversationId) {
    return (
      <div className="flex h-full flex-1 flex-col relative w-full overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-background/50 backdrop-blur-md z-10 min-h-[60px]">
          <SidebarTrigger />
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "rounded-full transition-all",
              showSuggestions
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
            onClick={() => setShowSuggestions(!showSuggestions)}
            title="Friend Suggestions"
          >
            <Users className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
          <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <MessageSquare className="h-10 w-10 text-primary" />
          </div>
          <h2 className="text-2xl font-bold">
            Select a chat to start messaging
          </h2>
          <p className="text-muted-foreground mt-2 max-w-sm">
            Choose from your existing conversations or start a new one with your
            friends.
          </p>
        </div>
      </div>
    );
  }

  // ─── Active conversation ───
  const activeConversation = conversations.find(
    (c: any) => c.id === activeConversationId,
  );
  const partner =
    activeConversation?.type === "PRIVATE"
      ? activeConversation.members.find(
          (m: any) => m.userId !== session?.user?.id,
        )?.user
      : null;
  const chatName = activeConversation?.name || partner?.name || "Chat";
  const chatImage = activeConversation?.image || partner?.image;
  const isOnline = partner && onlineUsers.has(partner.id);

  return (
    <div className="flex h-full w-full flex-col relative overflow-hidden bg-background min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3 bg-background/50 backdrop-blur-md z-10 min-h-[60px] shrink-0">
        <div className="flex items-center gap-3">
          <SidebarTrigger />
          <div className="relative">
            <Avatar className="h-10 w-10">
              <AvatarImage src={chatImage} />
              <AvatarFallback>{chatName[0]}</AvatarFallback>
            </Avatar>
            {isOnline && (
              <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-green-500" />
            )}
          </div>
          <div className="flex flex-col text-left">
            <span className="font-bold leading-none">{chatName}</span>
            <span className="text-[12px] text-muted-foreground mt-1">
              {isOnline ? "Active now" : "Offline"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-primary hover:bg-muted/50 rounded-full"
            onClick={() => handleInitiateCall("audio")}
          >
            <Phone className="h-5 w-5 fill-current" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-primary hover:bg-muted/50 rounded-full"
            onClick={() => handleInitiateCall("video")}
          >
            <Video className="h-5 w-5 fill-current" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "rounded-full transition-all",
              showSuggestions
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
            onClick={() => setShowSuggestions(!showSuggestions)}
          >
            <Users className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-primary hover:bg-muted/50 rounded-full"
          >
            <Info className="h-5 w-5 fill-current" />
          </Button>
        </div>
      </div>

      {/* Messages List - Fixed height container for scrolling */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-y-auto w-full custom-scrollbar scroll-smooth"
      >
        <div className="flex flex-col gap-1 p-4">
          {/* Chat intro */}
          <div className="flex flex-col items-center justify-center py-10 space-y-2 text-center">
            <Avatar className="h-20 w-20">
              <AvatarImage src={chatImage} />
              <AvatarFallback className="text-2xl font-bold">
                {chatName[0]}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-bold">{chatName}</h2>
            <p className="text-sm text-muted-foreground max-w-[200px]">
              You're connected on Messenger.
            </p>
          </div>

          {/* Loading state */}
          {loadingMessages && (
            <div className="flex items-center justify-center py-8">
              <div className="flex gap-1">
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:0.2s]" />
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg: any, index: number) => {
            const isMe = msg.senderId === session?.user?.id;
            const isLastFromSender =
              index === messages.length - 1 ||
              messages[index + 1].senderId !== msg.senderId;
            const isFirstFromSender =
              index === 0 || messages[index - 1].senderId !== msg.senderId;
            const isEditing = editingMessageId === msg.id;

            // Group reactions by emoji
            const reactionGroups = (msg.reactions || []).reduce(
              (acc: any, reaction: any) => {
                if (!acc[reaction.emoji]) acc[reaction.emoji] = [];
                acc[reaction.emoji].push(reaction);
                return acc;
              },
              {},
            );

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex w-full group/row",
                  isMe ? "justify-end" : "justify-start",
                  isFirstFromSender && "mt-3",
                )}
              >
                <div
                  className={cn(
                    "flex max-w-[85%] sm:max-w-[70%] items-end gap-2",
                    isMe && "flex-row-reverse",
                  )}
                >
                  {!isMe && isLastFromSender && (
                    <Avatar className="h-7 w-7 mb-1 shrink-0">
                      <AvatarImage src={msg.sender?.image} />
                      <AvatarFallback className="text-[10px]">
                        {msg.sender?.name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  {!isMe && !isLastFromSender && (
                    <div className="w-7 shrink-0" />
                  )}

                  <div className="flex flex-col group relative">
                    {/* Message Content */}
                    {isEditing ? (
                      <div className="flex flex-col gap-2 min-w-[200px]">
                        <Textarea
                          value={editContent}
                          onChange={(
                            e: React.ChangeEvent<HTMLTextAreaElement>,
                          ) => setEditContent(e.target.value)}
                          onKeyDown={(
                            e: React.KeyboardEvent<HTMLTextAreaElement>,
                          ) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSaveEdit();
                            }
                            if (e.key === "Escape") setEditingMessageId(null);
                          }}
                          className="rounded-xl bg-muted min-h-[40px] py-2"
                          autoFocus
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingMessageId(null)}
                          >
                            Cancel
                          </Button>
                          <Button size="sm" onClick={handleSaveEdit}>
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 group/bubble">
                        <div
                          className={cn(
                            "px-4 py-2 rounded-2xl text-[15px] leading-relaxed transition-all duration-200 relative",
                            isMe
                              ? "bg-primary text-primary-foreground rounded-br-md hover:bg-primary/90 shadow-sm"
                              : "bg-muted hover:bg-muted/80 rounded-bl-md",
                            msg.isDeleted && "opacity-50 italic",
                          )}
                        >
                          {msg.content}

                          {/* Reactions Display */}
                          {Object.keys(reactionGroups).length > 0 && (
                            <div
                              className={cn(
                                "absolute -bottom-2 flex gap-1 bg-background border rounded-full px-1.5 py-0.5 shadow-sm z-10",
                                isMe ? "right-0" : "left-0",
                              )}
                            >
                              {Object.entries(reactionGroups).map(
                                ([emoji, reactions]: [string, any]) => {
                                  const hasReacted = reactions.some(
                                    (r: any) => r.userId === session?.user?.id,
                                  );
                                  return (
                                    <button
                                      key={emoji}
                                      onClick={() =>
                                        handleToggleReaction(
                                          msg.id,
                                          emoji,
                                          hasReacted,
                                        )
                                      }
                                      className={cn(
                                        "text-[12px] hover:scale-125 transition-transform flex items-center gap-0.5",
                                        hasReacted && "grayscale-0",
                                      )}
                                      title={reactions
                                        .map((r: any) => r.user.name)
                                        .join(", ")}
                                    >
                                      {emoji}
                                      {reactions.length > 1 && (
                                        <span className="text-[10px] font-bold">
                                          {reactions.length}
                                        </span>
                                      )}
                                    </button>
                                  );
                                },
                              )}
                            </div>
                          )}
                        </div>

                        {/* Message Actions (Hover) */}
                        {!msg.isDeleted && (
                          <div
                            className={cn(
                              "flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity whitespace-nowrap",
                              isMe ? "flex-row-reverse" : "flex-row",
                            )}
                          >
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary"
                                >
                                  <Smile className="h-4 w-4" />
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-1 rounded-full flex gap-1 bg-background/95 backdrop-blur-sm border shadow-lg"
                                side="top"
                              >
                                {commonEmojis.map((emoji) => {
                                  const hasReacted = (msg.reactions || []).some(
                                    (r: any) =>
                                      r.userId === session?.user?.id &&
                                      r.emoji === emoji,
                                  );
                                  return (
                                    <Button
                                      key={emoji}
                                      variant="ghost"
                                      size="icon"
                                      className={cn(
                                        "h-8 w-8 rounded-full text-lg hover:scale-125 transition-transform",
                                        hasReacted && "bg-primary/10",
                                      )}
                                      onClick={() =>
                                        handleToggleReaction(
                                          msg.id,
                                          emoji,
                                          hasReacted,
                                        )
                                      }
                                    >
                                      {emoji}
                                    </Button>
                                  );
                                })}
                              </PopoverContent>
                            </Popover>

                            {isMe && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align={isMe ? "end" : "start"}
                                  className="w-40 rounded-xl"
                                >
                                  <DropdownMenuItem
                                    className="gap-2 cursor-pointer font-medium"
                                    onClick={() => {
                                      setEditingMessageId(msg.id);
                                      setEditContent(msg.content);
                                    }}
                                  >
                                    <Pencil className="h-4 w-4" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="gap-2 text-destructive focus:text-destructive cursor-pointer font-medium"
                                    onClick={() =>
                                      deleteMessageMutation.mutate(msg.id)
                                    }
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {isLastFromSender && (
                      <div
                        className={cn(
                          "text-[10px] text-muted-foreground mt-1 px-1 flex items-center gap-1",
                          isMe ? "justify-end" : "justify-start",
                        )}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {msg.isEdited && !msg.isDeleted && (
                          <span>• Edited</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing indicator */}
          {partnerTyping && (
            <div className="flex justify-start mt-3">
              <div className="flex items-end gap-2 max-w-[70%]">
                <Avatar className="h-7 w-7 mb-1 shrink-0">
                  <AvatarFallback className="text-[10px]">
                    {chatName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="bg-muted px-4 py-3 rounded-2xl rounded-bl-md flex gap-1 items-center">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0.2s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            </div>
          )}

          {/* Spacer for bottom */}
          <div className="h-4 shrink-0" />
        </div>
      </div>

      {/* Input Area */}
      <div className="p-4 bg-background/50 backdrop-blur-md border-t shrink-0">
        <form
          onSubmit={handleSendMessage}
          className="flex items-center gap-2 max-w-4xl mx-auto"
        >
          <div className="hidden sm:flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-primary rounded-full hover:bg-muted/50"
            >
              <PlusCircle className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-primary rounded-full hover:bg-muted/50"
            >
              <ImageIcon className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-primary rounded-full hover:bg-muted/50"
            >
              <Sticker className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-primary rounded-full hover:bg-muted/50"
            >
              <FileText className="h-5 w-5" />
            </Button>
          </div>

          <div className="flex flex-1 relative items-center">
            <Textarea
              value={newMessage}
              onChange={(e) => {
                setNewMessage(e.target.value);
                handleTypingIndicator();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Aa"
              className="rounded-2xl bg-muted border-none pr-10 focus-visible:ring-1 focus-visible:ring-primary/20 min-h-[40px] max-h-[150px] py-2.5 resize-none overflow-y-auto"
              rows={1}
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 bottom-1 text-primary hover:bg-transparent"
                >
                  <Smile className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0 border-none shadow-none mb-2"
                side="top"
                align="end"
              >
                <EmojiPicker
                  onEmojiClick={(emojiData) => {
                    setNewMessage((prev) => prev + emojiData.emoji);
                  }}
                  autoFocusSearch={false}
                  theme={"auto" as any}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex shrink-0">
            {newMessage.trim() ? (
              <Button
                type="submit"
                size="icon"
                className="bg-primary text-primary-foreground rounded-full hover:bg-primary/90 shadow-md"
              >
                <Send className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-primary rounded-full hover:bg-muted/50"
                onClick={handleLike}
              >
                <ThumbsUp className="h-5 w-5 fill-current" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
