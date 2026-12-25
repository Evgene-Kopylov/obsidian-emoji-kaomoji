import type { EmojiEntry, StandardEmojiEntry } from "./types";

/** Пять модификаторов тона кожи Unicode: 🏻🏼🏽🏾🏿. */
export const SKIN_TONE_COUNT = 5;

/** Цвета плиток: 0 — без тона, 1–5 — от светлого к тёмному. */
export const SKIN_TONE_COLORS = [
	"#ffcb4c",
	"#ffe0bd",
	"#f1c27d",
	"#e0ac69",
	"#c68642",
	"#8d5524",
];

export const SKIN_TONE_LABELS = [
	"Без тона кожи",
	"Светлый тон кожи",
	"Светло-средний тон кожи",
	"Средний тон кожи",
	"Тёмно-средний тон кожи",
	"Тёмный тон кожи",
];

export function hasSkinTones(entry: EmojiEntry): entry is StandardEmojiEntry {
	return entry.kind === "standard" && Array.isArray(entry.skinTones) && entry.skinTones.length > 0;
}

export function entryCharWithTone(entry: StandardEmojiEntry, tone: number): string {
	if (entry.skinTones && tone >= 1 && tone <= entry.skinTones.length) {
		return entry.skinTones[tone - 1] ?? entry.char;
	}
	return entry.char;
}
