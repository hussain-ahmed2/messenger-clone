"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { X, Bell } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";
import { socket } from "@/lib/socket";

export function FriendRequestsDialog({
  children,
}: {
  children?: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  // Track unseen request count separately for the badge (even when dialog is closed)
  const [unseenCount, setUnseenCount] = useState(0);

  const { data: requests = [] } = useQuery({
    queryKey: ["friend-requests"],
    queryFn: () => apiFetch("/friendship/requests"),
    // Fetch on mount so we have the badge count right away
  });

  // Update unseen count when requests data changes
  useEffect(() => {
    setUnseenCount(requests.length);
  }, [requests]);

  // ─── Socket: listen for incoming friend requests in real-time ───
  useEffect(() => {
    const handleFriendRequest = (data: any) => {
      // Refresh the requests list
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
      // Bump the unseen count
      setUnseenCount((prev) => prev + 1);
      // Show a toast notification
      toast.info(
        `${data.sender?.name || "Someone"} sent you a friend request!`,
        {
          action: {
            label: "View",
            onClick: () => setOpen(true),
          },
        },
      );
    };

    socket.on("friend_request_received", handleFriendRequest);
    return () => {
      socket.off("friend_request_received", handleFriendRequest);
    };
  }, [queryClient]);

  // Clear unseen count when dialog opens
  useEffect(() => {
    if (open) {
      setUnseenCount(0);
    }
  }, [open]);

  const handleAccept = async (requestId: string) => {
    try {
      await apiFetch("/friendship/accept", {
        method: "POST",
        body: JSON.stringify({ requestId }),
      });
      toast.success("Friend request accepted!");
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (error: any) {
      toast.error(error.message || "Failed to accept request");
    }
  };

  const handleDecline = async (requestId: string) => {
    try {
      await apiFetch("/friendship/decline", {
        method: "POST",
        body: JSON.stringify({ requestId }),
      });
      toast.success("Friend request declined.");
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
      queryClient.invalidateQueries({ queryKey: ["friend-suggestions"] });
    } catch (error: any) {
      toast.error(error.message || "Failed to decline request");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button
            variant="ghost"
            size="icon"
            className="relative rounded-full bg-muted/50 h-9 w-9 hover:bg-muted"
          >
            <Bell className="h-4 w-4" />
            {unseenCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-[10px] text-white flex items-center justify-center border-2 border-background animate-in zoom-in-50 duration-200">
                {unseenCount > 9 ? "9+" : unseenCount}
              </span>
            )}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] rounded-2xl bg-card/80 backdrop-blur-xl border-border/50">
        <DialogHeader>
          <DialogTitle>Friend Requests</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2 py-4 min-h-[100px] max-h-[400px] overflow-y-auto">
          {requests.map((request: any) => (
            <div
              key={request.id}
              className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={request.sender.image} />
                  <AvatarFallback>{request.sender.name[0]}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="font-medium text-sm">
                    {request.sender.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {request.sender.email}
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleAccept(request.id)}
                  className="rounded-full h-8 px-3"
                >
                  Accept
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDecline(request.id)}
                  className="rounded-full h-8 w-8 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {requests.length === 0 && (
            <p className="text-center text-muted-foreground py-8 text-sm">
              No new friend requests.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
