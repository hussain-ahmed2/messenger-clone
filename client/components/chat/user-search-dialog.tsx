"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, UserPlus, Check, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function UserSearchDialog({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const data = await apiFetch(
        `/friendship/search?q=${encodeURIComponent(query)}`,
      );
      setResults(data);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoading(false);
    }
  };

  const sendRequest = async (userId: string) => {
    try {
      await apiFetch("/friendship/request", {
        method: "POST",
        body: JSON.stringify({ receiverId: userId }),
      });
      toast.success("Friend request sent!");
      // Update UI to show request sent
      setResults(
        results.map((u) => (u.id === userId ? { ...u, requestSent: true } : u)),
      );
      // Invalidate suggestions since this user is no longer a suggestion
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
    } catch (error: any) {
      toast.error(error.message || "Failed to send friend request");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          setQuery("");
          setResults([]);
        }
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px] rounded-2xl bg-card/80 backdrop-blur-xl border-border/50">
        <DialogHeader>
          <DialogTitle>Add Friends</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <div className="flex gap-2">
            <Input
              placeholder="Search by name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="rounded-full bg-muted/50 border-none px-4"
            />
            <Button
              size="icon"
              onClick={handleSearch}
              disabled={loading}
              className="rounded-full shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </Button>
          </div>

          <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-none">
            {results.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-2 rounded-xl hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={user.image} />
                    <AvatarFallback>{user.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="font-medium text-sm">{user.name}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                </div>
                {user.requestSent ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled
                    className="gap-1 text-green-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span className="text-xs">Sent</span>
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => sendRequest(user.id)}
                    className="gap-1 h-8 rounded-full"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span className="text-xs">Add</span>
                  </Button>
                )}
              </div>
            ))}
            {results.length === 0 && !loading && query && (
              <p className="text-center text-muted-foreground py-4 text-sm">
                No users found.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
