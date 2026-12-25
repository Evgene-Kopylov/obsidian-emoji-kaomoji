import { MarkdownView, Modal, Notice, prepareFuzzySearch, type App } from "obsidian";
import {
	EMOJI_GRID_COLUMNS,
	KAOMOJI_PICKER_CHARS_PER_SPAN,
	KAOMOJI_PICKER_SPAN,
} from "./constants";
import { gridDirection, kaomojiGridSpan, moveGridIndexBySpans } from "./grid";
import { entryInsertText } from "./insert";
import { matchEntries } from "./search";
import { entryCharWithTone } from "./skin-tone";
import { createToneBar, type ToneBar } from "./tone-bar";
import type { EmojiEntry, EmojiHost } from "./types";

const SEARCH_DEBOUNCE_MS = 120;

/**
 * Окно выбора: только сами эмодзи, по 8 в ряд.
 * Кастомные показываются картинками, стандартные — символами.
 */
export class EmojiPickerModal extends Modal {
	private readonly host: EmojiHost;
	private searchEl!: HTMLInputElement;
	private gridEl!: HTMLElement;
	private statusEl!: HTMLElement;
	private statusTextEl!: HTMLElement;
	private toneBar!: ToneBar;
	private results: EmojiEntry[] = [];
	private selectedIndex = -1;
	private currentEntry: EmojiEntry | undefined;
	private tone = 0;
	private filterTimer: number | null = null;

	constructor(app: App, host: EmojiHost) {
		super(app);
		this.host = host;
	}

	override onOpen(): void {
		const { contentEl, titleEl } = this;
		contentEl.addClass("ces-picker");
		titleEl.setText("Эмодзи");

		this.searchEl = contentEl.createEl("input", {
			cls: "ces-picker-search",
			attr: { type: "search", placeholder: "Поиск эмодзи…" },
		});
		this.searchEl.addEventListener("input", () => {
			this.clearSelection();
			this.scheduleFilter();
		});
		this.searchEl.addEventListener("keydown", (event) => this.onSearchKeyDown(event));

		this.gridEl = contentEl.createDiv({ cls: "ces-picker-grid" });
		this.gridEl.addEventListener("keydown", (event) => this.onGridKeyDown(event));

		this.statusEl = contentEl.createDiv({ cls: "ces-picker-status" });
		this.statusTextEl = this.statusEl.createSpan({ cls: "ces-picker-status-text" });
		this.toneBar = createToneBar((tone) => this.setTone(tone));
		this.statusEl.appendChild(this.toneBar.el);

		this.render(this.host.registry.entries);
		this.searchEl.focus();
	}

	override onClose(): void {
		if (this.filterTimer) window.clearTimeout(this.filterTimer);
		this.contentEl.empty();
	}

	private scheduleFilter(): void {
		if (this.filterTimer) window.clearTimeout(this.filterTimer);
		this.filterTimer = window.setTimeout(() => this.filter(), SEARCH_DEBOUNCE_MS);
	}

	private filter(): void {
		const query = this.searchEl.value.trim();
		if (!query) {
			this.render(this.host.registry.entries);
			return;
		}

		const matches = matchEntries(
			this.host.registry.entries,
			query,
			prepareFuzzySearch(query),
		);
		this.render(matches.map((match) => match.entry));
	}

	private render(entries: EmojiEntry[]): void {
		this.results = entries;
		this.selectedIndex = -1;
		this.gridEl.empty();

		const fragment = document.createDocumentFragment();
		entries.forEach((entry, index) => {
			const item = document.createElement("button");
			item.type = "button";
			item.className = "ces-picker-item";
			if (entry.kind === "standard" && entry.wide) {
				item.classList.add("ces-picker-wide");
				item.style.gridColumn = `span ${kaomojiGridSpan(
					entry.char,
					KAOMOJI_PICKER_SPAN,
					KAOMOJI_PICKER_CHARS_PER_SPAN,
				)}`;
			}
			item.dataset.index = String(index);
			item.title =
				entry.kind === "custom"
					? `:${entry.displayName}: — ${entry.collection}`
					: `${entry.displayName} — ${entry.collection}`;

			if (entry.kind === "custom") {
				const img = this.host.createEmojiImg(entry);
				img.addClass("ces-picker-img");
				item.appendChild(img);
			} else {
				const span = document.createElement("span");
				span.className = "ces-picker-char";
				span.textContent = entryCharWithTone(entry, this.tone);
				item.appendChild(span);
			}

			item.addEventListener("mouseenter", () => this.showStatus(entry));
			item.addEventListener("click", () => this.insert(entry));
			fragment.appendChild(item);
		});

		this.gridEl.appendChild(fragment);
		this.showStatus(entries[0]);
	}

	private showStatus(entry: EmojiEntry | undefined): void {
		this.currentEntry = entry;
		this.statusTextEl.setText(entry ? this.statusLabel(entry) : "");
		this.toneBar.update(entry, this.tone);
	}

	private statusLabel(entry: EmojiEntry): string {
		if (entry.kind === "standard" && entry.wide) return entry.char;
		return `:${entry.displayName}:`;
	}

	private setTone(tone: number): void {
		if (this.tone === tone) return;
		this.tone = tone;
		this.updateTonePreviews();
		this.toneBar.update(this.currentEntry, this.tone);
	}

	private updateTonePreviews(): void {
		const items = this.gridEl.querySelectorAll<HTMLElement>(".ces-picker-item");
		items.forEach((item, index) => {
			const entry = this.results[index];
			if (!entry || entry.kind !== "standard") return;
			const charEl = item.querySelector<HTMLElement>(".ces-picker-char");
			if (charEl) charEl.textContent = entryCharWithTone(entry, this.tone);
		});
	}

	private clearSelection(): void {
		this.selectedIndex = -1;
		this.gridEl
			.querySelectorAll<HTMLElement>(".ces-picker-item.is-selected")
			.forEach((item) => item.removeClass("is-selected"));
	}

	/** Стрелки в поле поиска: вниз/вверх — ряд, влево/вправо — сосед. */
	private onSearchKeyDown(event: KeyboardEvent): void {
		const direction = gridDirection(event.key);
		if (direction) {
			event.preventDefault();

			if (this.selectedIndex < 0) {
				if (direction === "down") this.moveSelection(0);
				if (direction === "up") this.moveSelection(this.results.length - 1);
				return;
			}

			this.moveSelection(
				moveGridIndexBySpans(
					this.selectedIndex,
					direction,
					this.gridSpans(),
					EMOJI_GRID_COLUMNS,
				),
			);
			return;
		}

		if (event.key !== "Enter") return;
		event.preventDefault();
		const entry = this.results[this.selectedIndex] ?? this.results[0];
		if (entry) this.insert(entry);
	}

	/** Стрелки, когда фокус уже на кнопке-эмодзи (например, после Tab). */
	private onGridKeyDown(event: KeyboardEvent): void {
		const item = (event.target as HTMLElement | null)?.closest<HTMLElement>(".ces-picker-item");
		if (!item) return;

		const index = Number(item.dataset.index);
		if (Number.isNaN(index)) return;

		const direction = gridDirection(event.key);
		if (!direction) return;

		event.preventDefault();
		this.moveSelection(
			moveGridIndexBySpans(index, direction, this.gridSpans(), EMOJI_GRID_COLUMNS),
			true,
		);
	}

	private gridSpans(): number[] {
		return this.results.map((entry) =>
			entry.kind === "standard" && entry.wide
				? kaomojiGridSpan(
						entry.char,
						KAOMOJI_PICKER_SPAN,
						KAOMOJI_PICKER_CHARS_PER_SPAN,
					)
				: 1,
		);
	}

	private moveSelection(index: number, focus = false): void {
		if (this.results.length === 0) {
			this.selectedIndex = -1;
			return;
		}

		const clamped = Math.min(Math.max(index, 0), this.results.length - 1);
		this.selectedIndex = clamped;

		const items = this.gridEl.querySelectorAll<HTMLElement>(".ces-picker-item");
		items.forEach((item, position) => item.toggleClass("is-selected", position === clamped));

		const target = items[clamped];
		target?.scrollIntoView({ block: "nearest" });
		if (focus) target?.focus();
		this.showStatus(this.results[clamped]);
	}

	private insert(entry: EmojiEntry): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view) {
			new Notice("Нет активного редактора");
			return;
		}

		const text = entryInsertText(entry, this.tone);
		view.editor.replaceSelection(text);
		view.editor.focus();
		this.close();
	}
}
