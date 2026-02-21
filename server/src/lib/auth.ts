import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma.js";
import { admin } from "better-auth/plugins";
import { ac, roles } from "./permissions.js";
import { BETTER_AUTH_BASE_URL, FRONTEND_URL } from "./env.js";

export const auth = betterAuth({
	baseURL: BETTER_AUTH_BASE_URL,
	trustedOrigins: [FRONTEND_URL],
	database: prismaAdapter(prisma, {
		provider: "postgresql",
	}),
	emailAndPassword: {
		enabled: true,
	},
	plugins: [admin({ ac, roles })],
});
