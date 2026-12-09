import type { SearchResult } from "obsidian";
import type { EmojiEntry } from "./types";

export interface EntryMatch {
	entry: EmojiEntry;
	score: number;
	alias: string;
	exact: boolean;
}

/**
 * Формы алиаса, по которым ищем. Если в алиасе есть пробелы, его нельзя
 * набрать единым shortcode (триггер `:` не пропускает пробел), поэтому
 * дополнительно ищем те же слова через `_` и слитно: `:мягкая_улыбка` и
 * `:мягкаяулыбка` находят алиас «мягкая улыбка».
 */
function aliasForms(alias: string): string[] {
	if (!/\s/.test(alias)) return [alias];
	return [alias, alias.replace(/\s+/g, "_"), alias.replace(/\s+/g, "")];
}

/**
 * Общий поиск для пикера и inline-подсказок: алиасы — единственный источник.
 * Точное совпадение алиаса всегда выше, при равенстве — сначала кастомные.
 */
export function matchEntries(
	entries: EmojiEntry[],
	query: string,
	search: (text: string) => SearchResult | null,
): EntryMatch[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [];

	const matches: EntryMatch[] = [];

	for (const entry of entries) {
		let best: SearchResult | null = null;
		let bestAlias = "";
		let exact = false;

		for (const alias of entry.aliases) {
			for (const form of aliasForms(alias)) {
				const result = search(form);
				if (!result) continue;

				if (!best || result.score > best.score) {
					best = result;
					bestAlias = alias;
				}
				if (form.toLowerCase() === needle) {
					best = result;
					bestAlias = alias;
					exact = true;
					break;
				}
			}
			if (exact) break;
		}

		if (!best) continue;
		matches.push({
			entry,
			score: best.score,
			alias: bestAlias,
			exact,
		});
	}

	matches.sort((a, b) => {
		if (a.exact !== b.exact) return a.exact ? -1 : 1;
		if (a.score !== b.score) return b.score - a.score;
		if (a.entry.kind !== b.entry.kind) return a.entry.kind === "custom" ? -1 : 1;
		return 0;
	});

	return matches;
}
