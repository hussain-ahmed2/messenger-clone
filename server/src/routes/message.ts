import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { isAuthenticated } from "../middleware/auth.js";
import { io } from "../index.js";

const router = Router();

// Get messages for a specific conversation
router.get("/:conversationId", isAuthenticated, async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user.id;

    if (typeof conversationId !== "string") {
        return res.status(400).json({ message: "Invalid conversation ID" });
    }

    try {
        // Verify user is a member of the conversation
        const membership = await prisma.conversationMember.findFirst({
            where: {
                conversationId,
                userId
            }
        });

        if (!membership) {
            return res.status(403).json({ message: "You are not a member of this conversation" });
        }

        const messages = await prisma.message.findMany({
            where: {
                conversationId
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        image: true
                    }
                },
                reactions: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                }
            },
            orderBy: {
                createdAt: "asc"
            }
        });

        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: "Error fetching messages" });
    }
});

// Send a message
router.post("/", isAuthenticated, async (req, res) => {
    const { conversationId, content, fileUrl, fileType } = req.body;
    const userId = req.user.id;

    if (!content && !fileUrl) {
        return res.status(400).json({ message: "Message content or file is required" });
    }

    try {
        // Verify membership
        const membership = await prisma.conversationMember.findFirst({
            where: {
                conversationId,
                userId
            }
        });

        if (!membership) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const message = await prisma.message.create({
            data: {
                conversationId,
                senderId: userId,
                content,
                fileUrl,
                fileType
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        image: true
                    }
                },
                reactions: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                }
            }
        });

        // Update lastMessageAt for the conversation
        await prisma.conversation.update({
            where: { id: conversationId },
            data: { lastMessageAt: new Date() }
        });

        // Get all members of the conversation
        const members = await prisma.conversationMember.findMany({
            where: { conversationId },
            select: { userId: true }
        });

        // Emit to the conversation room (for ChatArea's message list)
        io.to(conversationId).emit("new_message", message);

        // Also emit to each member's personal room (for sidebar updates)
        // This ensures users receive updates even for conversations they haven't "joined"
        for (const member of members) {
            io.to(`user:${member.userId}`).emit("new_message", message);
        }

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: "Error sending message" });
    }
});

// Edit a message
router.patch("/:messageId", isAuthenticated, async (req, res) => {
    const { messageId } = req.params as { messageId: string };
    const { content } = req.body;
    const userId = req.user.id;

    try {
        const message = await prisma.message.findUnique({
            where: { id: messageId }
        });

        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }

        if (message.senderId !== userId) {
            return res.status(403).json({ message: "You can only edit your own messages" });
        }

        const updatedMessage = await prisma.message.update({
            where: { id: messageId as string },
            data: {
                content: content as string,
                isEdited: true
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        image: true
                    }
                },
                reactions: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                }
            }
        });

        io.to(updatedMessage.conversationId).emit("message_updated", updatedMessage);
        res.json(updatedMessage);
    } catch (error) {
        res.status(500).json({ message: "Error updating message" });
    }
});

// Soft delete a message
router.delete("/:messageId", isAuthenticated, async (req, res) => {
    const { messageId } = req.params as { messageId: string };
    const userId = req.user.id;

    try {
        const message = await prisma.message.findUnique({
            where: { id: messageId }
        });

        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }

        if (message.senderId !== userId) {
            return res.status(403).json({ message: "You can only delete your own messages" });
        }

        await prisma.message.update({
            where: { id: messageId as string },
            data: {
                content: "This message was deleted",
                isDeleted: true,
                fileUrl: null,
                fileType: null
            }
        });

        io.to(message.conversationId).emit("message_deleted", {
            messageId,
            conversationId: message.conversationId
        });

        res.json({ message: "Message deleted" });
    } catch (error) {
        res.status(500).json({ message: "Error deleting message" });
    }
});

// React to a message
router.post("/:messageId/react", isAuthenticated, async (req, res) => {
    const { messageId } = req.params as { messageId: string };
    const { emoji } = req.body;
    const userId = req.user.id;

    try {
        const message = await prisma.message.findUnique({
            where: { id: messageId }
        });

        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }

        // Add or update reaction
        await prisma.reaction.upsert({
            where: {
                messageId_userId_emoji: {
                    messageId: messageId as string,
                    userId,
                    emoji: emoji as string
                }
            },
            update: {}, // If it exists, do nothing (or we could allow changing emoji if we didn't use it in unique key)
            create: {
                messageId,
                userId,
                emoji
            }
        });

        const updatedMessage = await prisma.message.findUnique({
            where: { id: messageId },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        image: true
                    }
                },
                reactions: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                }
            }
        });

        io.to(message.conversationId).emit("message_updated", updatedMessage);
        res.json(updatedMessage);
    } catch (error) {
        res.status(500).json({ message: "Error reacting to message" });
    }
});

// Remove reaction
router.delete("/:messageId/react/:emoji", isAuthenticated, async (req, res) => {
    const { messageId, emoji } = req.params as { messageId: string; emoji: string };
    const userId = req.user.id;

    try {
        await prisma.reaction.delete({
            where: {
                messageId_userId_emoji: {
                    messageId,
                    userId,
                    emoji: decodeURIComponent(emoji)
                }
            }
        });

        const updatedMessage = await prisma.message.findUnique({
            where: { id: messageId },
            include: {
                sender: {
                    select: {
                        id: true,
                        name: true,
                        image: true
                    }
                },
                reactions: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                }
            }
        });

        io.to(updatedMessage?.conversationId || "").emit("message_updated", updatedMessage);
        res.json(updatedMessage);
    } catch (error) {
        res.status(500).json({ message: "Error removing reaction" });
    }
});

export default router;
