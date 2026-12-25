import { describe, expect, it } from "vitest";
import { entryInsertText } from "../src/insert";
import { escapeKaomoji } from "../src/kaomoji";
import { entryCharWithTone, hasSkinTones, normalizeSkinTone } from "../src/skin-tone";
import type { CustomEmojiEntry, StandardEmojiEntry } from "../src/types";

function standard(char: string, wide = false, skinTones?: string[]): StandardEmojiEntry {
	return {
		kind: "standard",
		char,
		displayName: "test",
		aliases: ["test"],
		collection: "Test",
		skinTones,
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

	it("эмодзи с тоном кожи вставляет выбранный вариант", () => {
		const tones = ["👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"];
		expect(entryInsertText(standard("👍", false, tones), 3)).toBe("👍🏽");
		expect(entryInsertText(standard("👍", false, tones), 0)).toBe("👍");
	});
});

describe("skin-tone", () => {
	const tones = ["👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"];

	it("определяет поддержку тона кожи", () => {
		expect(hasSkinTones(standard("👍", false, tones))).toBe(true);
		expect(hasSkinTones(standard("✝"))).toBe(false);
	});

	it("возвращает вариант тона и откатывается к базовому символу", () => {
		const entry = standard("👍", false, tones);
		expect(entryCharWithTone(entry, 1)).toBe("👍🏻");
		expect(entryCharWithTone(entry, 5)).toBe("👍🏿");
		expect(entryCharWithTone(entry, 0)).toBe("👍");
		expect(entryCharWithTone(entry, 6)).toBe("👍");
	});

	it("нормализует тон из настроек", () => {
		expect(normalizeSkinTone(0)).toBe(0);
		expect(normalizeSkinTone(5)).toBe(5);
		expect(normalizeSkinTone(6)).toBe(0);
		expect(normalizeSkinTone(-1)).toBe(0);
		expect(normalizeSkinTone(1.5)).toBe(0);
		expect(normalizeSkinTone(undefined)).toBe(0);
	});
});
