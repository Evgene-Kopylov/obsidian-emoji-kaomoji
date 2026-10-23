import type { SearchResult } from "obsidian";
import type { EmojiEntry } from "./types";

export interface EntryMatch {
	entry: EmojiEntry;
	score: number;
	alias: string;
	exact: boolean;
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

		for (const alias of entry.aliases) {
			const result = search(alias);
			if (!result) continue;

			if (!best || result.score > best.score) {
				best = result;
				bestAlias = alias;
			}
			if (alias.toLowerCase() === needle) {
				best = result;
				bestAlias = alias;
				break;
			}
		}

		if (!best) continue;
		matches.push({
			entry,
			score: best.score,
			alias: bestAlias,
			exact: bestAlias.toLowerCase() === needle,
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
