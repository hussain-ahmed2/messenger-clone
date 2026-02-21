import type { Request, Response, NextFunction } from "express";
import { auth } from "../lib/auth.js";

export const isAuthenticated = async (req: Request, res: Response, next: NextFunction) => {
    const session = await auth.api.getSession({
        headers: req.headers,
    });

    if (!session) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    req.user = session.user;
    req.session = session.session;
    next();
};

declare global {
    namespace Express {
        interface Request {
            user?: any;
            session?: any;
        }
    }
}
