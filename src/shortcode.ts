import type { CustomEmojiEntry } from "./types";

/** ASCII-слаг из имени коллекции: только строчные буквы, цифры и `_`. */
export function slugify(value: string): string {
	return value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
}

/**
 * Гарантирует уникальность shortcode среди кастомных эмодзи.
 *
 * Первый basename остаётся каноническим; при коллизии к следующему добавляется
 * префикс коллекции (`slug_basename`), а при повторной коллизии — счётчик.
 * Возвращает записи с уникальными `displayName` и список оригинальных коллизий.
 */
export function disambiguateShortcodes(entries: CustomEmojiEntry[]): {
	entries: CustomEmojiEntry[];
	collisions: string[];
} {
	const seen = new Map<string, CustomEmojiEntry>();
	const collisions: string[] = [];

	for (const entry of entries) {
		const original = entry.displayName;
		let shortcode = original;

		if (seen.has(shortcode)) {
			collisions.push(original);
			shortcode = `${entry.collectionSlug}_${original}`;

			let suffix = 2;
			while (seen.has(shortcode)) {
				shortcode = `${entry.collectionSlug}_${original}_${suffix}`;
				suffix += 1;
			}
		}

		entry.displayName = shortcode;
		seen.set(shortcode, entry);
	}

	return { entries, collisions };
}
