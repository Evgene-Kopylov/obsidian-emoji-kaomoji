import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
	normalizePath: (path: string) => path,
}));

import { loadRegistry } from "../src/registry";

const app = {
	vault: {
		adapter: {
			list: async () => ({ files: [], folders: [] }),
			read: async () => {
				throw new Error("чтение файлов не ожидалось");
			},
			getResourcePath: (path: string) => path,
		},
	},
};

describe("реестр", () => {
	it("добавляет каомодзи с флагом wide", async () => {
		const registry = await loadRegistry(app as never, "emojis");
		const kaomoji = registry.entries.filter(
			(entry) => entry.kind === "standard" && entry.wide,
		);

		expect(kaomoji.length).toBeGreaterThanOrEqual(150);
		expect(kaomoji.some((entry) => entry.aliases.includes("кошка"))).toBe(true);
	});

	it("сохраняет заголовок коллекции каомодзи", async () => {
		const registry = await loadRegistry(app as never, "emojis");
		const cat = registry.entries.find(
			(entry) => entry.kind === "standard" && entry.char === "(=^･ω･^=)",
		);

		expect(cat?.collection).toBe("Животные");
	});

	it("не помечает широкими обычные эмодзи и текстовые символы", async () => {
		const registry = await loadRegistry(app as never, "emojis");
		const wide = registry.entries.filter(
			(entry) => entry.kind === "standard" && entry.wide,
		);

		expect(wide.every((entry) => entry.collection !== "Стрелки")).toBe(true);
		expect(wide.every((entry) => entry.collection !== "Standard")).toBe(true);
	});
});
