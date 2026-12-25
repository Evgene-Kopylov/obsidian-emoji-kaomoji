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

	it("скрывает встроенные и свои каомодзи при includeKaomoji: false", async () => {
		const registry = await loadRegistry(app as never, "emojis", {
			includeKaomoji: false,
			customKaomoji: [{ char: "(^своя^)", aliases: ["своя"] }],
		});

		expect(
			registry.entries.some((entry) => entry.kind === "standard" && entry.wide),
		).toBe(false);
	});

	it("скрывает отдельные встроенные каомодзи", async () => {
		const registry = await loadRegistry(app as never, "emojis", {
			disabledKaomoji: ["(^_^)"],
		});

		expect(
			registry.entries.some(
				(entry) => entry.kind === "standard" && entry.char === "(^_^)",
			),
		).toBe(false);
		expect(
			registry.entries.some((entry) => entry.kind === "standard" && entry.wide),
		).toBe(true);
	});

	it("добавляет варианты тонов кожи к поддерживающим эмодзи", async () => {
		const registry = await loadRegistry(app as never, "emojis");
		const thumbsUp = registry.entries.find(
			(entry) => entry.kind === "standard" && entry.char === "👍",
		);
		const herb = registry.entries.find(
			(entry) => entry.kind === "standard" && entry.char === "🌿",
		);

		expect(thumbsUp?.kind === "standard" ? thumbsUp.skinTones : undefined).toEqual([
			"👍🏻",
			"👍🏼",
			"👍🏽",
			"👍🏾",
			"👍🏿",
		]);
		expect(herb?.kind === "standard" ? herb.skinTones : undefined).toBeUndefined();
	});

	it("добавляет свои каомодзи отдельной коллекцией", async () => {
		const registry = await loadRegistry(app as never, "emojis", {
			customKaomoji: [{ char: "(^своя^)", aliases: ["своя", "custom"] }],
		});
		const entry = registry.entries.find(
			(item) => item.kind === "standard" && item.char === "(^своя^)",
		);

		expect(entry).toMatchObject({
			kind: "standard",
			char: "(^своя^)",
			displayName: "своя",
			aliases: ["своя", "custom"],
			collection: "Мои каомодзи",
			wide: true,
		});
	});
});
