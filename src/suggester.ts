import {
	prepareFuzzySearch,
	EditorSuggest,
	type Editor,
	type EditorPosition,
	type EditorSuggestContext,
	type EditorSuggestTriggerInfo,
	type TFile,
} from "obsidian";
import {
	EMOJI_GRID_COLUMNS,
	KAOMOJI_SUGGEST_CHARS_PER_SPAN,
	KAOMOJI_SUGGEST_SPAN,
} from "./constants";
import {
	gridDirection,
	kaomojiGridSpan,
	moveGridIndexBySpans,
	type GridDirection,
} from "./grid";
import { entryInsertText } from "./insert";
import { matchEntries } from "./search";
import { entryCharWithTone } from "./skin-tone";
import { createToneBar, type ToneBar } from "./tone-bar";
import type { EmojiSuggestion, EmojiHost } from "./types";

/** Штатные клавиши списка, которые заменяем на двухмерную навигацию. */
const GRID_KEYS = new Set(["ArrowDown", "ArrowUp"]);

type ScopeKeyHandler = { key: string | null; cesGrid?: boolean };

/**
 * Внутренний рендерер подсказок Obsidian (`SuggestionRenderer`). В типы не
 * вынесен, но стабилен в 1.x: хранит выбранный индекс и умеет его менять с
 * подсветкой. Держим выбранную позицию только там — так визуальное выделение
 * и вставка не расходятся.
 */
interface NativeSuggest {
	selectedItem: number;
	setSelectedItem(index: number, event: KeyboardEvent | MouseEvent | null): void;
}

export class EmojiSuggest extends EditorSuggest<EmojiSuggestion> {
	private entries: EmojiSuggestion[] = [];
	private listEl: HTMLElement | null = null;
	private statusEl: HTMLElement | null = null;
	private statusTextEl: HTMLElement | null = null;
	private statusEntry: EmojiSuggestion | undefined;
	private toneBar: ToneBar | null = null;
	private tone = 0;
	private charEls = new Map<EmojiSuggestion, HTMLElement>();
	private gridKeysRegistered = false;

	constructor(private readonly host: EmojiHost) {
		super(host.app);
	}

	private get nativeSuggest(): NativeSuggest | undefined {
		return (this as unknown as { suggestions?: NativeSuggest }).suggestions;
	}

	private get selectedIndex(): number {
		const index = this.nativeSuggest?.selectedItem;
		return typeof index === "number" ? index : 0;
	}

	override onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		_file: TFile | null,
	): EditorSuggestTriggerInfo | null {
		if (!this.host.settings.enableSuggester) return null;

		const line = editor.getLine(cursor.line).slice(0, cursor.ch);

		// Алиасы могут быть кириллическими, поэтому буквы — любые Unicode.
		const match = line.match(/:([\p{L}\p{N}_+\-]+)$/u);
		if (!match) return null;

		// Триггерим только на границе слова.
		const colonIndex = match.index;
		if (colonIndex !== undefined && colonIndex > 0 && /[\p{L}\p{N}_]/u.test(line[colonIndex - 1])) {
			return null;
		}

		return {
			start: { line: cursor.line, ch: cursor.ch - match[0].length },
			end: cursor,
			query: match[1],
		};
	}

	override getSuggestions(context: EditorSuggestContext): EmojiSuggestion[] {
		const matches = matchEntries(
			this.host.registry.entries,
			context.query,
			prepareFuzzySearch(context.query),
		);

		// Показываем в пределах лимита Obsidian (по умолчанию 100); лишнее прокручивается.
		this.charEls.clear();
		this.entries = matches.slice(0, this.limit).map((match) => ({
			...match.entry,
			matchedAlias: match.alias,
		}));
		this.updateStatus(this.entries[0]);
		return this.entries;
	}

	override renderSuggestion(emoji: EmojiSuggestion, el: HTMLElement): void {
		el.addClass("ces-emoji-suggestion");
		if (emoji.kind === "standard" && emoji.wide) {
			el.addClass("ces-emoji-wide");
			el.style.gridColumn = `span ${kaomojiGridSpan(
				emoji.char,
				KAOMOJI_SUGGEST_SPAN,
				KAOMOJI_SUGGEST_CHARS_PER_SPAN,
			)}`;
		}

		// Попап может отрисовать элемент до вставки в список — ловим родителя и сразу, и после вставки.
		const attachList = () => {
			const list = el.parentElement;
			if (!list) return;
			this.listEl = list;
			list.addClass("ces-suggest-grid");
			this.attachStatus();
		};
		attachList();
		if (!this.listEl) queueMicrotask(attachList);

		this.ensureGridNavigation();

		const name = emoji.kind === "custom" ? `:${emoji.displayName}:` : emoji.displayName;
		el.setAttr("aria-label", name);

		if (emoji.kind === "custom") {
			const img = this.host.createEmojiImg(emoji);
			img.addClass("ces-emoji-suggestion-thumb");
			// Без alt-текста: в меню должны быть только картинки.
			img.alt = "";
			el.appendChild(img);
		} else {
			const span = el.createSpan({
				cls: "ces-emoji-char",
				text: entryCharWithTone(emoji, this.tone),
			});
			this.charEls.set(emoji, span);
		}

		el.addEventListener("mouseenter", () => this.updateStatus(emoji));
	}

	/**
	 * Штатная навигация списка ходит по одному элементу и не знает про сетку.
	 * Снимаем её обработчики со scope и ставим свои: влево/вправо — на 1,
	 * вверх/вниз — на целый ряд. Вставку (Enter/клик) оставляем штатной — она
	 * читает `selectedItem`, который мы двигаем по сетке.
	 */
	private ensureGridNavigation(): void {
		const scope = this.scope as unknown as { keys?: ScopeKeyHandler[] };
		if (Array.isArray(scope.keys)) {
			scope.keys = scope.keys.filter(
				(handler) => handler.cesGrid || !GRID_KEYS.has(handler.key ?? ""),
			);
		}

		if (this.gridKeysRegistered) return;
		this.registerGridKeys();
		this.gridKeysRegistered = true;
	}

	private registerGridKeys(): void {
		const bind = (key: string) => {
			const direction = gridDirection(key);
			if (!direction) return;
			const handler = this.scope.register(null, key, (event) => {
				event.preventDefault();
				this.moveSelection(direction, event);
				return false;
			}) as unknown as ScopeKeyHandler;
			handler.cesGrid = true;
		};

		bind("ArrowRight");
		bind("ArrowLeft");
		bind("ArrowDown");
		bind("ArrowUp");
	}

	private gridSpans(): number[] {
		return this.entries.map((entry) =>
			entry.kind === "standard" && entry.wide
				? kaomojiGridSpan(
						entry.char,
						KAOMOJI_SUGGEST_SPAN,
						KAOMOJI_SUGGEST_CHARS_PER_SPAN,
					)
				: 1,
		);
	}

	private moveSelection(direction: GridDirection, event: KeyboardEvent): void {
		if (this.entries.length === 0) return;
		const next = moveGridIndexBySpans(
			this.selectedIndex,
			direction,
			this.gridSpans(),
			EMOJI_GRID_COLUMNS,
		);
		this.nativeSuggest?.setSelectedItem(next, event);
		this.updateStatus(this.entries[next]);
	}

	/** Строка под сеткой с текстовым кодом выделенного эмодзи и тонами кожи. */
	private attachStatus(): void {
		const container = this.listEl?.parentElement;
		if (!container) return;
		if (this.statusEl?.parentElement === container) return;
		this.statusEl = container.createDiv({ cls: "ces-suggest-status" });
		this.statusTextEl = this.statusEl.createSpan({ cls: "ces-suggest-status-text" });
		this.toneBar = createToneBar((tone) => this.setTone(tone));
		this.statusEl.appendChild(this.toneBar.el);
		this.updateStatus(this.statusEntry ?? this.entries[0]);
	}

	private updateStatus(entry: EmojiSuggestion | undefined): void {
		this.statusEntry = entry;
		if (!this.statusEl || !this.statusTextEl) return;
		if (!entry) {
			this.statusTextEl.setText("");
			this.toneBar?.update(undefined, this.tone);
			return;
		}

		// У каомодзи нет shortcode: показываем сам смайлик, а не имя-алиас.
		const label = entry.kind === "standard" && entry.wide ? entry.char : `:${entry.displayName}:`;
		this.statusTextEl.setText(label);
		this.toneBar?.update(entry, this.tone);
	}

	private setTone(tone: number): void {
		if (this.tone === tone) return;
		this.tone = tone;
		for (const [entry, charEl] of this.charEls) {
			if (entry.kind === "standard") {
				charEl.textContent = entryCharWithTone(entry, this.tone);
			}
		}
		this.updateStatus(this.statusEntry);
	}

	override selectSuggestion(emoji: EmojiSuggestion, _evt: MouseEvent | KeyboardEvent): void {
		const context = this.context;
		if (!context) return;

		const { editor, start, end } = context;
		const inserted = entryInsertText(emoji, this.tone);
		editor.replaceRange(inserted, start, end);
		editor.setCursor({ line: start.line, ch: start.ch + inserted.length });
	}
}
