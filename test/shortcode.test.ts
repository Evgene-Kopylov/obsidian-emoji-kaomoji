import { describe, expect, it } from "vitest";
import { disambiguateShortcodes, slugify } from "../src/shortcode";
import type { CustomEmojiEntry } from "../src/types";

function entry(displayName: string, collectionSlug: string): CustomEmojiEntry {
	return {
		kind: "custom",
		path: `col/${displayName}.webp`,
		src: `app://${displayName}`,
		displayName,
		aliases: [displayName],
		collection: collectionSlug,
		collectionSlug,
	};
}

describe("slugify", () => {
	it("приводит к ascii-слагу", () => {
		expect(slugify("Animal Icons")).toBe("animal_icons");
		expect(slugify("AnimalIcons")).toBe("animalicons");
		expect(slugify("Logos (Kirnel)")).toBe("logos_kirnel");
		expect(slugify("  x_y  ")).toBe("x_y");
	});
});

describe("disambiguateShortcodes", () => {
	it("оставляет первый basename каноническим, остальные получают префикс коллекции", () => {
		const { entries, collisions } = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("cat_face", "darkvibeemoji"),
			entry("cat_face", "movieicons"),
		]);

		expect(entries.map((e) => e.displayName)).toEqual([
			"cat_face",
			"darkvibeemoji_cat_face",
			"movieicons_cat_face",
		]);
		expect(collisions).toEqual(["cat_face", "cat_face"]);
	});

	it("уникальные basename не трогает", () => {
		const { entries, collisions } = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("dog_face", "animalicons"),
		]);

		expect(entries.map((e) => e.displayName)).toEqual(["cat_face", "dog_face"]);
		expect(collisions).toEqual([]);
	});

	it("добавляет счётчик, если префикс тоже занят", () => {
		const { entries } = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("cat_face", "darkvibeemoji"),
			entry("cat_face", "darkvibeemoji"), // тот же слаг второй раз
		]);

		expect(entries.map((e) => e.displayName)).toEqual([
			"cat_face",
			"darkvibeemoji_cat_face",
			"darkvibeemoji_cat_face_2",
		]);
	});

	it("результат уникален для всех записей", () => {
		const input = [
			entry("bat", "a"),
			entry("bat", "b"),
			entry("bat", "c"),
			entry("bat", "d"),
			entry("bat", "e"),
			entry("bat", "f"),
		];
		const { entries } = disambiguateShortcodes(input);
		const names = entries.map((e) => e.displayName);
		expect(new Set(names).size).toBe(names.length);
	});
});
