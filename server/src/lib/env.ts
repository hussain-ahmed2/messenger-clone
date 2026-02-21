import "dotenv/config";

class Env {
	static get(key: string) {
		try {
			const value = process.env[key];
			if (!value) {
				throw new Error(`Missing environment variable: ${key}`);
			}
			return value;
		} catch (error) {
			console.error(error);
			return "";
		}
	}
}

export const DATABASE_URL = Env.get("DATABASE_URL");
export const PORT = Env.get("PORT");
export const FRONTEND_URL = Env.get("FRONTEND_URL");
export const BETTER_AUTH_BASE_URL = Env.get("BETTER_AUTH_BASE_URL");
