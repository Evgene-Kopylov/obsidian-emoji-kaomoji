import type { SearchResult } from "obsidian";
import { describe, expect, it } from "vitest";
import { DEFAULT_DISABLED_KAOMOJI, KAOMOJI_MAX_LENGTH } from "../src/constants";
import kaomoji from "../src/data/kaomoji.json";
import enLang from "../src/data/lang/en.json";
import ruLang from "../src/data/lang/ru.json";
import { normalizeCustomKaomoji, normalizeDisabledKaomoji } from "../src/kaomoji";
import { matchEntries } from "../src/search";
import type { EmojiEntry } from "../src/types";

interface TextSymbolsFile {
	defaultEnabled: string[];
	collections: Array<{
		title: string;
		symbols: Array<{ char: string; name: string }>;
	}>;
}

const data = kaomoji as TextSymbolsFile;
const enAliases = (enLang as unknown as { kaomoji: Record<string, string[]> }).kaomoji;
const ruAliases = (ruLang as unknown as { kaomoji: Record<string, string[]> }).kaomoji;

function allSymbols() {
	return data.collections.flatMap((collection) =>
		collection.symbols.map((symbol) => ({
			...symbol,
			aliases: [...(enAliases[symbol.name] ?? []), ...(ruAliases[symbol.name] ?? [])],
		})),
	);
}

function toEntries(): EmojiEntry[] {
	return data.collections.flatMap((collection) =>
		collection.symbols.map((symbol) => ({
			kind: "standard" as const,
			char: symbol.char,
			displayName: symbol.name,
			aliases: [
				...(enAliases[symbol.name] ?? []),
				...(ruAliases[symbol.name] ?? []),
			],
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

describe("умолчания каомодзи", () => {
	it("включает только записи из defaultEnabled", () => {
		const disabled = new Set(DEFAULT_DISABLED_KAOMOJI);
		const enabled = allSymbols()
			.filter((symbol) => !disabled.has(symbol.char))
			.map((symbol) => symbol.name);

		expect(new Set(enabled)).toEqual(new Set(data.defaultEnabled));
	});

	it("оставляет 1–5 ходовых в каждой коллекции", () => {
		const disabled = new Set(DEFAULT_DISABLED_KAOMOJI);
		for (const collection of data.collections) {
			const enabled = collection.symbols.filter((symbol) => !disabled.has(symbol.char));
			expect(enabled.length).toBeGreaterThanOrEqual(1);
			expect(enabled.length).toBeLessThanOrEqual(5);
		}
	});
});

describe("normalizeCustomKaomoji", () => {
	it("возвращает пустой массив, если настроек ещё нет", () => {
		expect(normalizeCustomKaomoji(undefined)).toEqual([]);
	});

	it("обрезает пробелы и выбрасывает пустые алиасы", () => {
		expect(
			normalizeCustomKaomoji([{ char: " (^_^) ", aliases: [" happy ", "", "радость"] }]),
		).toEqual([{ char: "(^_^)", aliases: ["happy", "радость"] }]);
	});

	it("падает на пустом или слишком длинном каомодзи", () => {
		expect(() => normalizeCustomKaomoji([{ char: " ", aliases: ["x"] }])).toThrow(
			/char пустой/,
		);
		expect(() =>
			normalizeCustomKaomoji([
				{ char: "x".repeat(KAOMOJI_MAX_LENGTH + 1), aliases: ["x"] },
			]),
		).toThrow(/длиннее/);
	});

	it("падает без алиасов и на неверном значении", () => {
		expect(() => normalizeCustomKaomoji([{ char: "(^_^)", aliases: [] }])).toThrow(
			/без алиасов/,
		);
		expect(() => normalizeCustomKaomoji({})).toThrow(/массивом/);
	});
});

describe("normalizeDisabledKaomoji", () => {
	it("возвращает пустой список, если настроек ещё нет", () => {
		expect(normalizeDisabledKaomoji(undefined)).toEqual([]);
	});

	it("принимает непустые строки", () => {
		expect(normalizeDisabledKaomoji(["(^_^)", "¯\\_(ツ)_/¯"])).toEqual([
			"(^_^)",
			"¯\\_(ツ)_/¯",
		]);
	});

	it("падает на пустой строке и неверном значении", () => {
		expect(() => normalizeDisabledKaomoji([""])).toThrow(/непустой строкой/);
		expect(() => normalizeDisabledKaomoji("x")).toThrow(/массивом/);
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

	it("находит многословный алиас через подчёркивание и слитно", () => {
		const viaUnderscore = matchEntries(entries, "мягкая_улыбка", includesSearch("мягкая_улыбка"));
		expect(viaUnderscore[0]?.entry.char).toBe("(^-^)");

		const viaJoined = matchEntries(entries, "мягкаяулыбка", includesSearch("мягкаяулыбка"));
		expect(viaJoined[0]?.entry.char).toBe("(^-^)");
	});
});
