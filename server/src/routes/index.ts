import { Router } from "express";

import friendshipRouter from "./friendship.js";
import conversationRouter from "./conversation.js";
import messageRouter from "./message.js";

const router = Router();

router.use("/friendship", friendshipRouter);
router.use("/conversation", conversationRouter);
router.use("/message", messageRouter);

export default router;
