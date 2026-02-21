import PrismaPkg from "../generated/prisma/index.js";
const { PrismaClient } = PrismaPkg;
import { PrismaPg } from "@prisma/adapter-pg";
import { DATABASE_URL } from "./env.js";

const pool = new PrismaPg({
	connectionString: DATABASE_URL,
});

export const prisma = new PrismaClient({ adapter: pool });
