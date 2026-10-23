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
	it("префиксует каждую запись слагом коллекции", () => {
		const entries = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("dog_face", "animalicons"),
		]);

		expect(entries.map((e) => e.displayName)).toEqual([
			"animalicons_cat_face",
			"animalicons_dog_face",
		]);
	});

	it("разные коллекции с одинаковым basename получают разные shortcode", () => {
		const entries = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("cat_face", "darkvibeemoji"),
		]);

		expect(entries.map((e) => e.displayName)).toEqual([
			"animalicons_cat_face",
			"darkvibeemoji_cat_face",
		]);
	});

	it("не зависит от порядка коллекций", () => {
		const bySlug = (list: CustomEmojiEntry[]) =>
			Object.fromEntries(list.map((e) => [e.collectionSlug, e.displayName]));

		const forward = disambiguateShortcodes([
			entry("cat_face", "animalicons"),
			entry("cat_face", "darkvibeemoji"),
		]);
		const reversed = disambiguateShortcodes([
			entry("cat_face", "darkvibeemoji"),
			entry("cat_face", "animalicons"),
		]);

		expect(bySlug(forward)).toEqual(bySlug(reversed));
	});

	it("бросает ошибку при одинаковом слаге", () => {
		expect(() =>
			disambiguateShortcodes([
				entry("cat_face", "animalicons"),
				entry("cat_face", "animalicons"),
			]),
		).toThrow(/animalicons_cat_face/);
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
		const names = disambiguateShortcodes(input).map((e) => e.displayName);
		expect(new Set(names).size).toBe(names.length);
	});
});
