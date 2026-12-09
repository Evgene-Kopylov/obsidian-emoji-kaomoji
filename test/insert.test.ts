import { describe, expect, it } from "vitest";
import { entryInsertText } from "../src/insert";
import { escapeKaomoji } from "../src/kaomoji";
import type { CustomEmojiEntry, StandardEmojiEntry } from "../src/types";

function standard(char: string, wide = false): StandardEmojiEntry {
	return {
		kind: "standard",
		char,
		displayName: "test",
		aliases: ["test"],
		collection: "Test",
		wide: wide || undefined,
	};
}

function custom(displayName: string): CustomEmojiEntry {
	return {
		kind: "custom",
		path: `col/${displayName}.webp`,
		src: `app://${displayName}`,
		displayName,
		aliases: [displayName],
		collection: "Test",
		collectionSlug: "test",
	};
}

describe("escapeKaomoji", () => {
	it("экранирует метасимволы Markdown", () => {
		expect(escapeKaomoji("(*^▽^*)")).toBe("(\\*^▽^\\*)");
		expect(escapeKaomoji("¯\\_(ツ)_/¯")).toBe("¯\\\\\\_(ツ)\\_/¯");
		expect(escapeKaomoji("(＃`Д´)")).toBe("(＃\\`Д´)");
		expect(escapeKaomoji("<o>|_")).toBe("\\<o\\>\\|\\_");
	});

	it("не трогает каомодзи без метасимволов", () => {
		expect(escapeKaomoji("(＾▽＾)")).toBe("(＾▽＾)");
	});
});

describe("entryInsertText", () => {
	it("кастомный — shortcode с пробелом", () => {
		expect(entryInsertText(custom("cat_face"))).toBe(":cat_face: ");
	});

	it("стандартный эмодзи — сам символ", () => {
		expect(entryInsertText(standard("✝"))).toBe("✝");
	});

	it("каомодзи — экранированный текст", () => {
		expect(entryInsertText(standard("(*^▽^*)", true))).toBe("(\\*^▽^\\*)");
	});

	it("широкая запись без спецсимволов не меняется", () => {
		expect(entryInsertText(standard("(＾▽＾)", true))).toBe("(＾▽＾)");
	});
});
