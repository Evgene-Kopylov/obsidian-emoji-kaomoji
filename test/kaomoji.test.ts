import type { SearchResult } from "obsidian";
import { describe, expect, it } from "vitest";
import kaomoji from "../src/data/kaomoji.json";
import { matchEntries } from "../src/search";
import type { EmojiEntry } from "../src/types";

interface TextSymbolsFile {
	collections: Array<{
		title: string;
		symbols: Array<{ char: string; name: string; aliases: string[] }>;
	}>;
}

const data = kaomoji as TextSymbolsFile;

function allSymbols() {
	return data.collections.flatMap((collection) => collection.symbols);
}

function toEntries(): EmojiEntry[] {
	return data.collections.flatMap((collection) =>
		collection.symbols.map((symbol) => ({
			kind: "standard" as const,
			char: symbol.char,
			displayName: symbol.name,
			aliases: symbol.aliases,
			collection: collection.title,
			wide: true,
		})),
	);
}

function includesSearch(needle: string) {
	return (text: string): SearchResult | null =>
		text.toLowerCase().includes(needle.toLowerCase()) ? { score: 0, matches: null } : null;
}

describe("kaomoji.json", () => {
	it("содержит достаточно каомодзи в нескольких коллекциях", () => {
		expect(data.collections.length).toBeGreaterThanOrEqual(8);
		expect(allSymbols().length).toBeGreaterThanOrEqual(150);
	});

	it("у каждой записи заполнены char, name и aliases", () => {
		for (const symbol of allSymbols()) {
			expect(symbol.char.trim().length).toBeGreaterThan(0);
			expect(symbol.name).toMatch(/^[a-z0-9_]+$/);
			expect(symbol.aliases.length).toBeGreaterThan(0);
			for (const alias of symbol.aliases) {
				expect(alias).toBe(alias.trim());
				expect(alias.length).toBeGreaterThan(0);
			}
		}
	});

	it("имена и сами каомодзи уникальны", () => {
		const names = allSymbols().map((symbol) => symbol.name);
		const chars = allSymbols().map((symbol) => symbol.char);
		expect(new Set(names).size).toBe(names.length);
		expect(new Set(chars).size).toBe(chars.length);
	});

	it("есть и русские, и английские алиасы", () => {
		const aliases = allSymbols().flatMap((symbol) => symbol.aliases);
		expect(aliases.some((alias) => /[а-яё]/i.test(alias))).toBe(true);
		expect(aliases.some((alias) => /^[a-z][a-z ]*$/i.test(alias))).toBe(true);
	});

	it("каомодзи не длиннее 18 знаков — иначе не влезают в ячейку", () => {
		for (const symbol of allSymbols()) {
			expect(symbol.char.length).toBeLessThanOrEqual(18);
		}
	});
});

describe("поиск каомодзи", () => {
	const entries = toEntries();

	it("находит кошку по русскому алиасу", () => {
		const [first] = matchEntries(entries, "кошка", includesSearch("кошка"));
		expect(first?.entry.char).toBe("(=^･ω･^=)");
	});

	it("находит пожимание плечами по английскому алиасу", () => {
		const results = matchEntries(entries, "shrug", includesSearch("shrug"));
		expect(results.map((result) => result.entry.char)).toContain("¯\\_(ツ)_/¯");
	});

	it("точное совпадение алиаса выше нечёткого", () => {
		const results = matchEntries(entries, "cat", includesSearch("cat"));
		expect(results[0]?.entry.char).toBe("(=^･ω･^=)");
	});
});
