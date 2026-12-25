import type { EmojiEntry, StandardEmojiEntry } from "./types";

/** Пять модификаторов тона кожи Unicode: 🏻🏼🏽🏾🏿. */
export const SKIN_TONE_COUNT = 5;

/** Цвета плиток тонов 1–5: от светлого к тёмному. */
export const SKIN_TONE_COLORS = [
	"#ffe0bd",
	"#f1c27d",
	"#e0ac69",
	"#c68642",
	"#8d5524",
];

export const SKIN_TONE_LABELS = [
	"Светлый тон кожи",
	"Светло-средний тон кожи",
	"Средний тон кожи",
	"Тёмно-средний тон кожи",
	"Тёмный тон кожи",
];

/** Варианты для настройки тона по умолчанию. */
export const SKIN_TONE_OPTIONS = [
	{ value: 0, label: "No tone" },
	{ value: 1, label: "Light" },
	{ value: 2, label: "Medium-light" },
	{ value: 3, label: "Medium" },
	{ value: 4, label: "Medium-dark" },
	{ value: 5, label: "Dark" },
];

/** Приводит значение из data.json к допустимому тону: 0 — без тона, 1–5 — оттенки. */
export function normalizeSkinTone(value: unknown): number {
	if (typeof value !== "number" || !Number.isInteger(value)) return 0;
	return value >= 0 && value <= SKIN_TONE_COUNT ? value : 0;
}

export function hasSkinTones(entry: EmojiEntry): entry is StandardEmojiEntry {
	return entry.kind === "standard" && Array.isArray(entry.skinTones) && entry.skinTones.length > 0;
}

export function entryCharWithTone(entry: StandardEmojiEntry, tone: number): string {
	if (entry.skinTones && tone >= 1 && tone <= entry.skinTones.length) {
		return entry.skinTones[tone - 1] ?? entry.char;
	}
	return entry.char;
}
