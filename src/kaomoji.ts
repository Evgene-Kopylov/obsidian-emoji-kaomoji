import { KAOMOJI_MAX_LENGTH } from "./constants";
import type { CustomKaomoji } from "./types";

/**
 * Символы, которые Markdown трактует как разметку внутри строки. В каомодзи
 * встречаются обратный слэш, звёздочка, подчёркивание, обратная кавычка,
 * угловые скобки и вертикальная черта. Без экранирования `(*^▽^*)` теряет
 * звёздочки, а `¯\_(ツ)_/¯` — обратный слэш.
 */
const MARKDOWN_INLINE_SPECIALS = /[\\`*_<>|]/g;

/** Экранирует каомодзи так, чтобы Markdown показал его символ в символ. */
export function escapeKaomoji(char: string): string {
	return char.replace(MARKDOWN_INLINE_SPECIALS, "\\$&");
}

/** Проверяет список отключённых встроенных каомодзи из настроек. */
export function normalizeDisabledKaomoji(value: unknown): string[] {
	if (value === undefined) return [];
	if (!Array.isArray(value)) {
		throw new Error("Custom emojis: disabledKaomoji должен быть массивом");
	}

	return value.map((item, index) => {
		if (typeof item !== "string" || item.length === 0) {
			throw new Error(
				`Custom emojis: disabledKaomoji[${index}] должен быть непустой строкой`,
			);
		}
		return item;
	});
}

/** Проверяет и приводит каомодзи из настроек к безопасному виду. */
export function normalizeCustomKaomoji(value: unknown): CustomKaomoji[] {
	if (value === undefined) return [];
	if (!Array.isArray(value)) {
		throw new Error("Custom emojis: customKaomoji должен быть массивом");
	}

	return value.map((item, index) => {
		if (!item || typeof item !== "object") {
			throw new Error(`Custom emojis: customKaomoji[${index}] должен быть объектом`);
		}

		const { char, aliases } = item as Partial<CustomKaomoji>;
		const text = typeof char === "string" ? char.trim() : "";
		if (!text) {
			throw new Error(`Custom emojis: customKaomoji[${index}].char пустой`);
		}
		if (text.length > KAOMOJI_MAX_LENGTH) {
			throw new Error(
				`Custom emojis: customKaomoji[${index}].char длиннее ${KAOMOJI_MAX_LENGTH} символов`,
			);
		}
		if (!Array.isArray(aliases)) {
			throw new Error(`Custom emojis: customKaomoji[${index}].aliases должен быть массивом`);
		}

		const cleanAliases = aliases
			.filter((alias): alias is string => typeof alias === "string")
			.map((alias) => alias.trim())
			.filter((alias) => alias.length > 0);

		if (cleanAliases.length === 0) {
			throw new Error(`Custom emojis: customKaomoji[${index}] без алиасов`);
		}

		return { char: text, aliases: cleanAliases };
	});
}
