import { escapeKaomoji } from "./kaomoji";
import { entryCharWithTone } from "./skin-tone";
import type { EmojiEntry } from "./types";

/**
 * Текст, который вставляется в заметку для записи реестра: shortcode для
 * кастомных, символ для стандартных, экранированный каомодзи для широких
 * текстовых записей. Для стандартных эмодзи с тоном кожи берётся вариант тона.
 */
export function entryInsertText(entry: EmojiEntry, tone = 0): string {
	if (entry.kind === "custom") return `:${entry.displayName}: `;
	if (entry.wide) return escapeKaomoji(entry.char);
	return entryCharWithTone(entry, tone);
}
