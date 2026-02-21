import express from "express";
import "dotenv/config";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { createServer } from "http";
import { Server } from "socket.io";
import { FRONTEND_URL, PORT } from "./lib/env.js";
import { auth } from "./lib/auth.js";
import routes from "./routes/index.js";

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: [FRONTEND_URL],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Track online users: userId -> Set of socketIds
const onlineUsers = new Map<string, Set<string>>();

io.on("connection", (socket) => {
  let registeredUserId: string | null = null;
  console.log("A user connected:", socket.id);

  // Register user to their personal room for targeted events  
  socket.on("register_user", (userId: string) => {
    registeredUserId = userId;
    socket.join(`user:${userId}`);
    
    // Add socket to online users tracking
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    const userSockets = onlineUsers.get(userId)!;
    const wasOffline = userSockets.size === 0;
    userSockets.add(socket.id);

    console.log(`User ${socket.id} registered as user:${userId}`);

    // If this is the user's first socket, notify others they are online
    if (wasOffline) {
      io.emit("user_status", { userId, status: "online" });
    }

    // Send the current list of online users to the newly connected user
    const currentlyOnline = Array.from(onlineUsers.keys()).filter(id => onlineUsers.get(id)!.size > 0);
    socket.emit("online_users", currentlyOnline);
  });

  // ─── WebRTC Signaling ───
  socket.on("call_user", (data: { to: string; signal: any; from: any; type: 'audio' | 'video' }) => {
    console.log(`Relaying call from ${data.from.id} to ${data.to}`);
    io.to(`user:${data.to}`).emit("incoming_call", {
      signal: data.signal,
      from: data.from,
      type: data.type
    });
  });

  socket.on("answer_call", (data: { to: string; signal: any }) => {
    console.log(`Relaying answer to ${data.to}`);
    io.to(`user:${data.to}`).emit("call_accepted", data.signal);
  });

  socket.on("ice_candidate", (data: { to: string; candidate: any }) => {
    io.to(`user:${data.to}`).emit("ice_candidate", data.candidate);
  });

  socket.on("end_call", (data: { to: string }) => {
    io.to(`user:${data.to}`).emit("call_ended");
  });

  socket.on("join_conversation", (conversationId) => {
    socket.join(conversationId);
    console.log(`User ${socket.id} joined conversation: ${conversationId}`);
  });

  socket.on("typing", (data) => {
    socket.to(data.conversationId).emit("typing", data);
  });

  socket.on("stop_typing", (data) => {
    socket.to(data.conversationId).emit("stop_typing", data);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
    
    if (registeredUserId) {
      const userSockets = onlineUsers.get(registeredUserId);
      if (userSockets) {
        userSockets.delete(socket.id);
        // If no more sockets for this user, notify others they are offline
        if (userSockets.size === 0) {
          io.emit("user_status", { userId: registeredUserId, status: "offline" });
        }
      }
    }
  });
});

export { io };

app.use(
	cors({
		origin: FRONTEND_URL,
		methods: ["GET", "POST", "PUT", "DELETE"],
		credentials: true,
	}),
);

app.use(express.json());

app.use("/api/auth", toNodeHandler(auth));
app.use("/api", routes);

server.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
});
