export async function tryCatch<T>(fn: () => Promise<T> | T) {
	try {
		const data = await fn();
		return [null, data] as const;
	} catch (error) {
		return [error instanceof Error ? error : new Error("Unknown error"), null] as const;
	}
}
