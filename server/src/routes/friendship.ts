import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { isAuthenticated } from "../middleware/auth.js";
import { io } from "../index.js";

const router = Router();

// Send friend request
router.post("/request", isAuthenticated, async (req, res) => {
    const { receiverId } = req.body;
    const senderId = req.user.id;

    if (senderId === receiverId) {
        return res.status(400).json({ message: "You cannot add yourself as a friend" });
    }

    try {
        const existingFriendship = await prisma.friendship.findFirst({
            where: {
                OR: [
                    { senderId: senderId, receiverId: receiverId },
                    { senderId: receiverId, receiverId: senderId }
                ]
            }
        });

        if (existingFriendship) {
            return res.status(400).json({ message: "Friendship or request already exists" });
        }

        const friendship = await prisma.friendship.create({
            data: {
                senderId,
                receiverId,
                status: "PENDING"
            },
            include: {
                sender: {
                    select: { id: true, name: true, image: true, email: true }
                }
            }
        });

        // Notify the receiver in real-time
        io.to(`user:${receiverId}`).emit("friend_request_received", {
            id: friendship.id,
            sender: friendship.sender,
            createdAt: friendship.createdAt,
        });

        res.status(201).json(friendship);
    } catch (error) {
        res.status(500).json({ message: "Error sending friend request" });
    }
});

// Get pending friend requests
router.get("/requests", isAuthenticated, async (req, res) => {
    const userId = req.user.id;

    try {
        const requests = await prisma.friendship.findMany({
            where: {
                receiverId: userId,
                status: "PENDING"
            },
            include: {
                sender: {
                    select: { id: true, name: true, image: true, email: true }
                }
            }
        });

        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: "Error fetching requests" });
    }
});

// Accept friend request
router.post("/accept", isAuthenticated, async (req, res) => {
    const { requestId } = req.body;
    const userId = req.user.id;

    try {
        const friendship = await prisma.friendship.findUnique({
            where: { id: requestId },
            include: {
                sender: {
                    select: { id: true, name: true, image: true }
                },
                receiver: {
                    select: { id: true, name: true, image: true }
                }
            }
        });

        if (!friendship || friendship.receiverId !== userId || friendship.status !== "PENDING") {
            return res.status(404).json({ message: "Request not found or not for you" });
        }

        const updatedFriendship = await prisma.friendship.update({
            where: { id: requestId },
            data: { status: "ACCEPTED" }
        });

        // Notify BOTH users that the friendship was accepted
        io.to(`user:${friendship.senderId}`).emit("friend_request_accepted", {
            friendshipId: friendship.id,
            friend: friendship.receiver, // The acceptor is now the sender's new friend
        });
        io.to(`user:${friendship.receiverId}`).emit("friend_request_accepted", {
            friendshipId: friendship.id,
            friend: friendship.sender, // The requester is now the acceptor's new friend
        });

        res.json(updatedFriendship);
    } catch (error) {
        res.status(500).json({ message: "Error accepting friend request" });
    }
});

// Decline friend request
router.post("/decline", isAuthenticated, async (req, res) => {
    const { requestId } = req.body;
    const userId = req.user.id;

    try {
        const friendship = await prisma.friendship.findUnique({
            where: { id: requestId }
        });

        if (!friendship || friendship.receiverId !== userId || friendship.status !== "PENDING") {
            return res.status(404).json({ message: "Request not found or not for you" });
        }

        await prisma.friendship.delete({
            where: { id: requestId }
        });

        res.json({ message: "Friend request declined" });
    } catch (error) {
        res.status(500).json({ message: "Error declining friend request" });
    }
});

// Get friend list
router.get("/friends", isAuthenticated, async (req, res) => {
    const userId = req.user.id;

    try {
        const friends = await prisma.friendship.findMany({
            where: {
                OR: [
                    { senderId: userId, status: "ACCEPTED" },
                    { receiverId: userId, status: "ACCEPTED" }
                ]
            },
            include: {
                sender: {
                    select: { id: true, name: true, image: true }
                },
                receiver: {
                    select: { id: true, name: true, image: true }
                }
            }
        });

        const formattedFriends = friends.map(f => 
            f.senderId === userId ? f.receiver : f.sender
        );

        res.json(formattedFriends);
    } catch (error) {
        res.status(500).json({ message: "Error fetching friends" });
    }
});

// Search users to add
router.get("/search", isAuthenticated, async (req, res) => {
    const { q } = req.query;
    const userId = req.user.id;

    if (!q || typeof q !== "string") {
        return res.status(400).json({ message: "Query parameter required" });
    }

    try {
        const users = await prisma.user.findMany({
            where: {
                AND: [
                    {
                        OR: [
                            { name: { contains: q, mode: "insensitive" } },
                            { email: { contains: q, mode: "insensitive" } }
                        ]
                    },
                    { id: { not: userId } }
                ]
            },
            select: { id: true, name: true, image: true, email: true },
            take: 10
        });

        res.json(users);
    } catch (error) {
        res.status(500).json({ message: "Error searching users" });
    }
});

// Get friend suggestions (users who are not friends yet)
router.get("/suggestions", isAuthenticated, async (req, res) => {
    const userId = req.user.id;

    try {
        // Get current friends and pending requests
        const existingFriendships = await prisma.friendship.findMany({
            where: {
                OR: [
                    { senderId: userId },
                    { receiverId: userId }
                ]
            },
            select: {
                senderId: true,
                receiverId: true
            }
        });

        const excludedUserIds = new Set([
            userId,
            ...existingFriendships.flatMap(f => [f.senderId, f.receiverId])
        ]);

        const suggestions = await prisma.user.findMany({
            where: {
                id: { notIn: Array.from(excludedUserIds) }
            },
            select: { id: true, name: true, image: true, email: true },
            take: 10
        });

        res.json(suggestions);
    } catch (error) {
        res.status(500).json({ message: "Error fetching suggestions" });
    }
});

export default router;
