import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { isAuthenticated } from "../middleware/auth.js";

const router = Router();

// Get all conversations for the current user
router.get("/", isAuthenticated, async (req, res) => {
    const userId = req.user.id;

    try {
        const conversations = await prisma.conversation.findMany({
            where: {
                members: {
                    some: {
                        userId: userId
                    }
                }
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                image: true
                            }
                        }
                    }
                },
                messages: {
                    orderBy: {
                        createdAt: "desc"
                    },
                    take: 1
                }
            },
            orderBy: {
                lastMessageAt: "desc"
            }
        });

        res.json(conversations);
    } catch (error) {
        res.status(500).json({ message: "Error fetching conversations" });
    }
});

// Create or get a private 1-on-1 conversation
router.post("/private", isAuthenticated, async (req, res) => {
    const { partnerId } = req.body;
    const userId = req.user.id;

    if (!partnerId) return res.status(400).json({ message: "Partner ID is required" });

    try {
        // Check if conversation already exists
        const existingConversation = await prisma.conversation.findFirst({
            where: {
                type: "PRIVATE",
                AND: [
                    { members: { some: { userId: userId } } },
                    { members: { some: { userId: partnerId } } }
                ]
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                image: true
                            }
                        }
                    }
                }
            }
        });

        if (existingConversation) {
            return res.json(existingConversation);
        }

        // Create new conversation
        const newConversation = await prisma.conversation.create({
            data: {
                type: "PRIVATE",
                members: {
                    create: [
                        { userId: userId },
                        { userId: partnerId }
                    ]
                }
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                image: true
                            }
                        }
                    }
                }
            }
        });

        res.status(201).json(newConversation);
    } catch (error) {
        res.status(500).json({ message: "Error creating conversation" });
    }
});

// Create a group conversation
router.post("/group", isAuthenticated, async (req, res) => {
    const { name, userIds } = req.body; // userIds should be an array of friend IDs
    const userId = req.user.id;

    if (!name || !userIds || !Array.isArray(userIds)) {
        return res.status(400).json({ message: "Invalid group data" });
    }

    try {
        const conversation = await prisma.conversation.create({
            data: {
                name,
                type: "GROUP",
                members: {
                    create: [
                        { userId: userId, role: "ADMIN" },
                        ...userIds.map((id: string) => ({ userId: id }))
                    ]
                }
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                image: true
                            }
                        }
                    }
                }
            }
        });

        res.status(201).json(conversation);
    } catch (error) {
        res.status(500).json({ message: "Error creating group" });
    }
});

export default router;
