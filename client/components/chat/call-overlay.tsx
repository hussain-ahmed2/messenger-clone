"use client";

import { useEffect, useRef, useState } from "react";
import { useChatStore } from "@/lib/store";
import { socket } from "@/lib/socket";
import Peer from "simple-peer";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  PhoneOff,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Maximize2,
  Minimize2,
  Phone,
  Monitor,
  MonitorOff,
  Maximize,
  Minimize,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface CallOverlayProps {
  session: any;
}

export function CallOverlay({ session }: CallOverlayProps) {
  const { call, endCall, setCall } = useChatStore();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(call?.type === "audio");
  const [isMinimized, setIsMinimized] = useState(false);
  const [isPartnerMuted, setIsPartnerMuted] = useState(false);
  const [isPartnerVideoOff, setIsPartnerVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [videoFit, setVideoFit] = useState<"cover" | "contain">("contain");

  const hasInitialized = useRef(false);
  const peerRef = useRef<Peer.Instance | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const cameraPreviewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Simple-peer polyfills for modern browser environments
  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).global = window;
      (window as any).process = { env: {} };
      // Buffer is often required by simple-peer for signaling data
      if (!(window as any).Buffer) {
        import("buffer")
          .then(({ Buffer }) => {
            (window as any).Buffer = Buffer;
          })
          .catch((err) => console.error("Failed to load Buffer polyfill", err));
      }
    }
  }, []);

  // Ensure isVideoOff is correct for the current call type when it starts
  useEffect(() => {
    if (call && !hasInitialized.current) {
      setIsVideoOff(call.type === "audio");
    }
  }, [call]);

  // Sync local stream to video element whenever it changes or camera is toggled
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      // Clear srcObject first to ensure a 'fresh' attachment when switching streams
      localVideoRef.current.srcObject = null;

      if (isVideoOff && !isScreenSharing) {
        // Only keep it null if camera is off and we aren't screen sharing
      } else {
        console.log("CallOverlay: Syncing local stream to video element", {
          isScreenSharing,
        });
        localVideoRef.current.srcObject = localStream;
        localVideoRef.current
          .play()
          .catch((e) => console.error("Error playing local video", e));
      }
    }
  }, [localStream, isVideoOff, isMinimized, call?.active, isScreenSharing]);

  // Sync remote stream to video element whenever it changes
  useEffect(() => {
    const syncRemote = () => {
      if (remoteVideoRef.current && remoteStream && !isPartnerVideoOff) {
        console.log("CallOverlay: Syncing remote stream to video element");
        remoteVideoRef.current.srcObject = remoteStream;
        remoteVideoRef.current
          .play()
          .catch((e) => console.error("Error playing remote video", e));
      }
    };

    const timer = setTimeout(syncRemote, 100);
    return () => clearTimeout(timer);
  }, [remoteStream, isMinimized, call?.active, isPartnerVideoOff]);

  // Sync camera preview (for corner view during screen share)
  useEffect(() => {
    if (
      cameraPreviewRef.current &&
      streamRef.current &&
      isScreenSharing &&
      !isVideoOff
    ) {
      cameraPreviewRef.current.srcObject = streamRef.current;
      cameraPreviewRef.current
        .play()
        .catch((e) => console.error("Error playing mini camera", e));
    }
  }, [isScreenSharing, isVideoOff, isMinimized]);

  useEffect(() => {
    const initCall = async () => {
      // Prevent double-initialization
      if (hasInitialized.current || !call) return;

      console.log("CallOverlay: Initializing media/peer", {
        isOutgoing: call?.isOutgoing,
        type: call?.type,
      });
      hasInitialized.current = true;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video:
            call.type === "video"
              ? {
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                  facingMode: "user",
                }
              : false,
          audio: true,
        });

        console.log("CallOverlay: Got local media stream");
        setLocalStream(stream);
        streamRef.current = stream;

        // Emit initial status
        if (call.partner?.id) {
          socket.emit("media_status_update", {
            to: call.partner.id,
            isMuted: false,
            isVideoOff: call.type === "audio",
          });
        }

        if (call.isOutgoing) {
          console.log("CallOverlay: Creating initiator peer instance");
          const peer = new Peer({
            initiator: true,
            trickle: false,
            stream: stream,
            config: {
              iceServers: [
                { urls: "stun:stun.l.google.com:19302" },
                { urls: "stun:stun1.l.google.com:19302" },
                { urls: "stun:stun2.l.google.com:19302" },
              ],
            },
          });

          peer.on("signal", (data) => {
            console.log(
              "CallOverlay: Peer signal generated, emitting call_user",
            );
            socket.emit("call_user", {
              to: call.partner.id,
              signal: data,
              from: {
                id: session?.user?.id,
                name: session?.user?.name,
                image: session?.user?.image,
              },
              type: call.type,
            });
          });

          peer.on("stream", (remote) => {
            console.log("CallOverlay: Remote stream received");
            setRemoteStream(remote);
          });

          peer.on("error", (err) => {
            console.error("CallOverlay: Peer error:", err);
            handleEndCall();
          });

          socket.on("call_accepted", (signal) => {
            console.log("CallOverlay: Partner accepted call, signaling peer");
            peer.signal(signal);
            setCall((prev: any) => ({ ...prev, active: true }));
          });

          peerRef.current = peer;
        } else if (call.isIncoming && call.active) {
          console.log("CallOverlay: Creating receiver peer instance");
          const peer = new Peer({
            initiator: false,
            trickle: false,
            stream: stream,
            config: {
              iceServers: [
                { urls: "stun:stun.l.google.com:19302" },
                { urls: "stun:stun1.l.google.com:19302" },
                { urls: "stun:stun2.l.google.com:19302" },
              ],
            },
          });

          peer.on("signal", (data) => {
            console.log(
              "CallOverlay: Peer signal generated, emitting answer_call",
            );
            socket.emit("answer_call", {
              to: call.partner.id,
              signal: data,
            });
          });

          peer.on("stream", (remote) => {
            console.log("CallOverlay: Remote stream received as receiver");
            setRemoteStream(remote);
          });

          peer.on("error", (err) => {
            console.error("CallOverlay: Peer error (receiver):", err);
            handleEndCall();
          });

          console.log("CallOverlay: Signaling receiver peer with offer");
          peer.signal(call.signal);
          peerRef.current = peer;
        }
      } catch (err: any) {
        console.error("CallOverlay: Media/Peer init failed:", err);
        toast.error(
          "Call Error: " + (err.message || "Could not access media devices"),
        );
        handleEndCall();
      }
    };

    if (call?.active || call?.isOutgoing) {
      initCall();
    }

    const handleCallEnded = () => {
      console.log("CallOverlay: Call ended event received");
      toast.info("Call ended");
      handleEndCall();
    };

    const handleMediaStatusUpdate = (data: {
      isMuted: boolean;
      isVideoOff: boolean;
    }) => {
      console.log("CallOverlay: Partner media status update", data);
      setIsPartnerMuted(data.isMuted);
      setIsPartnerVideoOff(data.isVideoOff);
    };

    socket.on("call_ended", handleCallEnded);
    socket.on("media_status_update", handleMediaStatusUpdate);

    return () => {
      socket.off("call_accepted");
      socket.off("call_ended", handleCallEnded);
      socket.off("media_status_update");
    };
  }, [call?.active, call?.isOutgoing]);

  const handleEndCall = (shouldEmit = true) => {
    console.log("CallOverlay: handleEndCall", { shouldEmit });
    if (shouldEmit && call?.partner?.id) {
      socket.emit("end_call", { to: call.partner.id });
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (peerRef.current) {
      peerRef.current.destroy();
    }
    hasInitialized.current = false;
    endCall();
  };

  const toggleMute = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        const newMutedState = !audioTrack.enabled;
        audioTrack.enabled = newMutedState;
        setIsMuted(!newMutedState);

        socket.emit("media_status_update", {
          to: call?.partner?.id,
          isMuted: !newMutedState,
          isVideoOff,
        });
      }
    }
  };

  const toggleVideo = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        const newVideoState = !videoTrack.enabled;
        videoTrack.enabled = newVideoState;
        setIsVideoOff(!newVideoState);

        socket.emit("media_status_update", {
          to: call?.partner?.id,
          isMuted,
          isVideoOff: !newVideoState,
        });
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!peerRef.current || !call) return;

    try {
      if (!isScreenSharing) {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });

        console.log("CallOverlay: Started screen share");
        screenStreamRef.current = screenStream;

        const videoTrack = screenStream.getVideoTracks()[0];
        if (videoTrack) {
          // Replace camera track with screen track in the peer connection
          if (streamRef.current?.getVideoTracks()[0]) {
            peerRef.current.replaceTrack(
              streamRef.current!.getVideoTracks()[0],
              videoTrack,
              streamRef.current!,
            );
          } else {
            // If no camera track was active, we may need to handle it differently
            // but simple-peer usually expects an existing track to replace
            peerRef.current.addTrack(videoTrack, streamRef.current!);
          }

          videoTrack.onended = () => stopScreenShare();
        }

        setLocalStream(screenStream);
        setIsScreenSharing(true);
      } else {
        stopScreenShare();
      }
    } catch (err) {
      console.error("Screen share failed:", err);
      toast.error("Screen share failed");
    }
  };

  const stopScreenShare = () => {
    console.log("CallOverlay: stopScreenShare called");
    if (!peerRef.current || !isScreenSharing) return;

    // 1. Replace track FIRST while both are valid
    if (streamRef.current) {
      const screenTrack = screenStreamRef.current?.getVideoTracks()[0];
      const cameraTrack = streamRef.current?.getVideoTracks()[0];

      if (cameraTrack && screenTrack) {
        console.log("CallOverlay: Replacing screen track with camera track");
        // Ensure camera track is enabled
        cameraTrack.enabled = !isVideoOff;

        try {
          peerRef.current.replaceTrack(
            screenTrack,
            cameraTrack,
            streamRef.current!,
          );
        } catch (e) {
          console.error("Failed to replace track during stop:", e);
        }
      }
    }

    // 2. Stop the screen tracks
    if (screenStreamRef.current) {
      console.log("CallOverlay: Stopping screen tracks");
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
    }

    // 3. Restore local state
    setLocalStream(streamRef.current);
    setIsScreenSharing(false);
    screenStreamRef.current = null;
    toast.info("Screen sharing stopped");
  };

  if (!call) return null;

  // Render incoming call state if NOT active and NOT outgoing
  if (call.isIncoming && !call.active) {
    return (
      <div className="fixed inset-0 z-9999 flex items-center justify-center bg-zinc-950/90 backdrop-blur-md animate-in fade-in duration-300">
        <div className="bg-card w-full max-sm:mx-4 max-w-sm rounded-[40px] p-8 shadow-2xl border border-white/10 flex flex-col items-center text-center space-y-8">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
            <Avatar className="h-28 w-28 border-4 border-background relative z-10 shadow-xl">
              <AvatarImage src={call.partner.image} />
              <AvatarFallback className="text-3xl font-bold bg-primary/10 text-primary">
                {call.partner.name?.[0]}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-bold">{call.partner.name}</h2>
            <p className="text-muted-foreground animate-pulse text-lg">
              Incoming {call.type} call...
            </p>
          </div>

          <div className="flex gap-8 pt-4">
            <Button
              size="icon"
              variant="destructive"
              className="h-20 w-20 rounded-full shadow-2xl shadow-destructive/20 hover:scale-110 transition-transform active:scale-95"
              onClick={() => handleEndCall()}
            >
              <PhoneOff className="h-8 w-8" />
            </Button>
            <Button
              size="icon"
              className="h-20 w-20 rounded-full bg-green-500 hover:bg-green-600 shadow-2xl shadow-green-500/20 hover:scale-110 transition-transform active:scale-95"
              onClick={() =>
                setCall((prev: any) => ({ ...prev, active: true }))
              }
            >
              <Phone className="h-8 w-8" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Active or Outgoing Call UI
  return (
    <div
      className={cn(
        "fixed z-9999 transition-all duration-500 ease-in-out",
        isMinimized
          ? "bottom-4 right-4 w-72 h-48 rounded-2xl overflow-hidden shadow-2xl border-2 border-primary/20 bg-card"
          : "inset-0 bg-zinc-950",
      )}
    >
      {/* Background/Remote Video */}
      <div className="relative w-full h-full bg-black">
        {call.type === "video" && remoteStream && !isPartnerVideoOff ? (
          <div className="relative w-full h-full">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={cn(
                "w-full h-full",
                videoFit === "cover" ? "object-cover" : "object-contain",
              )}
            />
            {isPartnerMuted && (
              <div className="absolute top-8 left-8 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full flex items-center gap-2 border border-white/10">
                <MicOff className="h-4 w-4 text-red-500" />
                <span className="text-white text-sm font-medium">Muted</span>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center space-y-6">
            <Avatar className="h-40 w-40 border-8 border-white/5 shadow-2xl relative">
              <AvatarImage src={call.partner.image} />
              <AvatarFallback className="text-5xl font-bold">
                {call.partner.name?.[0]}
              </AvatarFallback>
              {isPartnerMuted && (
                <div className="absolute bottom-2 right-2 bg-red-500 p-2 rounded-full border-4 border-black">
                  <MicOff className="h-5 w-5 text-white" />
                </div>
              )}
            </Avatar>
            <div className="text-center space-y-2">
              <h3 className="text-white text-2xl font-bold">
                {call.partner.name}
              </h3>
              {!call.active && (
                <p className="text-white/40 animate-pulse text-lg font-medium">
                  Calling...
                </p>
              )}
              {call.active && call.type === "audio" && (
                <p className="text-primary font-medium">Connected</p>
              )}
            </div>
          </div>
        )}

        {/* Local Video Preview (Picture-in-picture) */}
        {!isMinimized && call.type === "video" && (
          <div className="absolute top-8 right-8 w-56 aspect-video rounded-[20px] overflow-hidden shadow-2xl border-2 border-white/10 bg-zinc-900 group">
            {isVideoOff ? (
              <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                <VideoOff className="h-10 w-10 text-white/10" />
              </div>
            ) : (
              <div className="relative w-full h-full">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={cn(
                    "w-full h-full object-cover",
                    !isScreenSharing && "-scale-x-100", // Mirror only camera, not screen share
                  )}
                />

                {/* Mini camera preview when screen sharing */}
                {isScreenSharing && !isVideoOff && (
                  <div className="absolute bottom-2 right-2 w-20 h-15 rounded-xl overflow-hidden border-2 border-primary shadow-2xl bg-black/60 transition-all hover:scale-110">
                    <video
                      ref={cameraPreviewRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover -scale-x-100"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Controls Overlay */}
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 p-12 flex flex-col items-center gap-8 bg-linear-to-t from-black/90 via-black/40 to-transparent transition-opacity duration-300",
            isMinimized
              ? "p-4 gap-3 bg-black/60 opacity-0 hover:opacity-100"
              : "opacity-100",
          )}
        >
          <div className="flex items-center gap-6">
            {!isMinimized && (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  className={cn(
                    "h-14 w-14 rounded-full transition-all active:scale-90",
                    isMuted
                      ? "bg-red-500 text-white hover:bg-red-600"
                      : "bg-white/10 text-white hover:bg-white/20",
                  )}
                  onClick={toggleMute}
                >
                  {isMuted ? (
                    <MicOff className="h-6 w-6" />
                  ) : (
                    <Mic className="h-6 w-6" />
                  )}
                </Button>

                {call.type === "video" && (
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      className={cn(
                        "h-14 w-14 rounded-full transition-all active:scale-90",
                        isVideoOff
                          ? "bg-red-500 text-white hover:bg-red-600"
                          : "bg-white/10 text-white hover:bg-white/20",
                      )}
                      onClick={toggleVideo}
                    >
                      {isVideoOff ? (
                        <VideoOff className="h-6 w-6" />
                      ) : (
                        <VideoIcon className="h-6 w-6" />
                      )}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className={cn(
                        "h-14 w-14 rounded-full transition-all active:scale-90",
                        isScreenSharing
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "bg-white/10 text-white hover:bg-white/20",
                      )}
                      onClick={toggleScreenShare}
                    >
                      {isScreenSharing ? (
                        <MonitorOff className="h-6 w-6" />
                      ) : (
                        <Monitor className="h-6 w-6" />
                      )}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className={cn(
                        "h-14 w-14 rounded-full transition-all active:scale-90",
                        videoFit === "contain"
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "bg-white/10 text-white hover:bg-white/20",
                      )}
                      onClick={() =>
                        setVideoFit((prev) =>
                          prev === "cover" ? "contain" : "cover",
                        )
                      }
                      title={
                        videoFit === "cover" ? "Fit to Window" : "Fill Screen"
                      }
                    >
                      {videoFit === "cover" ? (
                        <Minimize className="h-6 w-6" />
                      ) : (
                        <Maximize className="h-6 w-6" />
                      )}
                    </Button>
                  </>
                )}
              </>
            )}

            <Button
              size="icon"
              variant="destructive"
              className={cn(
                "rounded-full shadow-2xl shadow-destructive/40 hover:scale-110 active:scale-95 transition-all",
                isMinimized ? "h-12 w-12" : "h-16 w-16",
              )}
              onClick={() => handleEndCall()}
            >
              <PhoneOff className="h-8 w-8" />
            </Button>

            {!isMinimized && (
              <Button
                size="icon"
                variant="ghost"
                className="h-14 w-14 rounded-full bg-white/10 text-white hover:bg-white/20 transition-all active:scale-90"
                onClick={() => setIsMinimized(true)}
              >
                <Minimize2 className="h-6 w-6" />
              </Button>
            )}
          </div>
        </div>

        {isMinimized && (
          <Button
            size="icon"
            variant="ghost"
            className="absolute top-3 right-3 h-10 w-10 rounded-full bg-black/50 text-white hover:bg-black/70 backdrop-blur-md"
            onClick={() => setIsMinimized(false)}
          >
            <Maximize2 className="h-5 w-5" />
          </Button>
        )}
      </div>
    </div>
  );
}
