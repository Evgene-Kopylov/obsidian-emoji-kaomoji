import { escapeKaomoji } from "./kaomoji";
import type { EmojiEntry } from "./types";

/**
 * Текст, который вставляется в заметку для записи реестра: shortcode для
 * кастомных, символ для стандартных, экранированный каомодзи для широких
 * текстовых записей.
 */
export function entryInsertText(entry: EmojiEntry): string {
	if (entry.kind === "custom") return `:${entry.displayName}: `;
	if (entry.wide) return escapeKaomoji(entry.char);
	return entry.char;
}
