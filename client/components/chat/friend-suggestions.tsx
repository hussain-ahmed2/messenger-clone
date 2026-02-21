"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UserPlus, X, Heart, Users, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useChatStore } from "@/lib/store";

export function FriendSuggestions() {
  const queryClient = useQueryClient();
  const { setShowSuggestions, onlineUsers } = useChatStore();

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ["friend-suggestions"],
    queryFn: () => apiFetch("/friendship/suggestions"),
  });

  const sendRequestMutation = useMutation({
    mutationFn: (receiverId: string) =>
      apiFetch("/friendship/request", {
        method: "POST",
        body: JSON.stringify({ receiverId }),
      }),
    onSuccess: () => {
      toast.success("Friend request sent!");
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to send request");
    },
  });

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b px-4 py-4 min-h-[60px]">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-bold text-lg">Suggestions</h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setShowSuggestions(false)}
          className="rounded-full hover:bg-muted"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-4 space-y-6">
          <div className="bg-primary/5 rounded-2xl p-4 border border-primary/10">
            <h3 className="text-sm font-medium text-primary flex items-center gap-2 mb-2">
              <Users className="h-4 w-4" />
              Grow your circle
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Connect with people you may know to start new conversations and
              share moments.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                People you may know
              </span>
              <span className="text-xs text-primary font-medium cursor-pointer hover:underline">
                See all
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-4 pt-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 animate-pulse"
                  >
                    <div className="h-12 w-12 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-24 bg-muted rounded" />
                      <div className="h-3 w-32 bg-muted rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="text-center py-12 px-4">
                <div className="h-16 w-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No new suggestions right now. Check back later!
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {suggestions.map((user: any) => {
                  const isOnline = onlineUsers.has(user.id);
                  return (
                    <div
                      key={user.id}
                      className="group flex items-center gap-3 p-3 rounded-2xl transition-all hover:bg-muted/50 border border-transparent hover:border-border/50"
                    >
                      <div className="relative">
                        <Avatar className="h-12 w-12 border-2 border-background shadow-sm">
                          <AvatarImage src={user.image} />
                          <AvatarFallback className="bg-primary/10 text-primary font-medium">
                            {user.name && user.name[0]}
                          </AvatarFallback>
                        </Avatar>
                        {isOnline && (
                          <div className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-green-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold truncate">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {user.email}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="rounded-full h-9 w-9 opacity-0 group-hover:opacity-100 transition-opacity bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
                        onClick={() => sendRequestMutation.mutate(user.id)}
                        disabled={sendRequestMutation.isPending}
                      >
                        <UserPlus className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 border-t bg-muted/30">
        <Button className="w-full rounded-xl gap-2 shadow-lg shadow-primary/20">
          <UserPlus className="h-4 w-4" />
          Invite Friends
        </Button>
      </div>
    </div>
  );
}
