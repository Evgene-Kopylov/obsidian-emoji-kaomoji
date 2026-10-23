import type { CustomEmojiEntry } from "./types";

/** ASCII-слаг из имени коллекции: только строчные буквы, цифры и `_`. */
export function slugify(value: string): string {
	return value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
}

/**
 * Каждый кастомный эмодзи получает shortcode с префиксом коллекции
 * (`animalicons_cat_face`). Имя не зависит от порядка и набора коллекций.
 *
 * Дубликат shortcode — ошибка данных: бросаем исключение, плагин не должен
 * молча продолжать работу.
 */
export function disambiguateShortcodes(entries: CustomEmojiEntry[]): CustomEmojiEntry[] {
	const seen = new Map<string, CustomEmojiEntry>();
	const result: CustomEmojiEntry[] = [];

	for (const entry of entries) {
		const shortcode = `${entry.collectionSlug}_${entry.displayName}`;

		if (seen.has(shortcode)) {
			throw new Error(`Custom emojis: дублирующийся shortcode «${shortcode}» в индексе`);
		}

		entry.displayName = shortcode;
		seen.set(shortcode, entry);
		result.push(entry);
	}

	return result;
}
