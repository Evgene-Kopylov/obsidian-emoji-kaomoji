import { describe, expect, it } from "vitest";
import kaomoji from "../src/data/kaomoji.json";
import enLang from "../src/data/lang/en.json";
import ruLang from "../src/data/lang/ru.json";
import standard from "../src/data/standard-emoji.json";
import textSymbols from "../src/data/text-symbols.json";

type Library = "standard-emoji" | "text-symbols" | "kaomoji";
type LanguageFile = Record<Library, Record<string, string[]>>;

const en = enLang as unknown as LanguageFile;
const ru = ruLang as unknown as LanguageFile;

const LIBRARIES: Array<{ key: Library; names: string[] }> = [
	{ key: "standard-emoji", names: standard.emojis.map((entry) => entry.name) },
	{
		key: "text-symbols",
		names: textSymbols.collections.flatMap((collection) =>
			collection.symbols.map((symbol) => symbol.name),
		),
	},
	{
		key: "kaomoji",
		names: kaomoji.collections.flatMap((collection) =>
			collection.symbols.map((symbol) => symbol.name),
		),
	},
];

describe("языковые наборы алиасов", () => {
	it("английский набор совпадает со структурой библиотек", () => {
		for (const { key, names } of LIBRARIES) {
			expect(Object.keys(en[key]).sort(), key).toEqual([...names].sort());
		}
	});

	it("русский набор совпадает со структурой библиотек", () => {
		for (const { key, names } of LIBRARIES) {
			expect(Object.keys(ru[key]).sort(), key).toEqual([...names].sort());
		}
	});

	it("английский и русский наборы совпадают по ключам", () => {
		for (const { key } of LIBRARIES) {
			expect(Object.keys(ru[key]).sort(), key).toEqual(Object.keys(en[key]).sort());
		}
	});

	it("у каждой записи есть непустые алиасы в обоих языках", () => {
		const missing: string[] = [];
		for (const { key, names } of LIBRARIES) {
			for (const name of names) {
				if (!(en[key][name]?.length > 0)) missing.push(`en/${key}/${name}`);
				if (!(ru[key][name]?.length > 0)) missing.push(`ru/${key}/${name}`);
			}
		}

		if (missing.length > 0) {
			const preview = missing.slice(0, 20).join(", ");
			const rest = missing.length > 20 ? ` … ещё ${missing.length - 20}` : "";
			throw new Error(`Нет алиасов (${missing.length}): ${preview}${rest}`);
		}
	});

	it("алиасы записаны без лишних пробелов и дублей", () => {
		for (const { key, names } of LIBRARIES) {
			for (const name of names) {
				for (const list of [en[key][name] ?? [], ru[key][name] ?? []]) {
					for (const alias of list) {
						expect(alias).toBe(alias.trim());
						expect(alias.length).toBeGreaterThan(0);
					}
					expect(new Set(list.map((alias) => alias.toLowerCase())).size).toBe(list.length);
				}
			}
		}
	});
});
