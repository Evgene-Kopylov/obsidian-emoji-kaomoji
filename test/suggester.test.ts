import { beforeEach, describe, expect, it, vi } from "vitest";

// Мокаем Obsidian до импорта класса: нам нужны база EditorSuggest и поиск.
vi.mock("obsidian", () => {
	class Scope {
		keys: Array<Record<string, unknown>> = [];

		register(_modifiers: unknown, key: string | null, func: (event: unknown) => unknown) {
			const handler: Record<string, unknown> = { key, modifiers: null, func };
			this.keys.push(handler);
			return handler;
		}
	}

	class EditorSuggest {
		scope = new Scope();
		context: unknown = null;
		suggestions = { selectedItem: 0, setSelectedItem: (_index: number) => {} };

		constructor(public app: unknown) {
			// Штатные обработчики, как у Obsidian: вверх/вниз ходят по одному элементу.
			this.scope.register([], "ArrowUp", () => {
				this.suggestions.selectedItem = Math.max(0, this.suggestions.selectedItem - 1);
			});
			this.scope.register([], "ArrowDown", () => {
				this.suggestions.selectedItem += 1;
			});
			this.scope.register([], "Enter", () => {
				this.context = "selected";
			});
			this.suggestions.setSelectedItem = (index: number) => {
				this.suggestions.selectedItem = index;
			};
		}

		close(): void {}
	}

	return {
		EditorSuggest,
		prepareFuzzySearch: (query: string) => (text: string) => {
			return text.toLowerCase().includes(query.toLowerCase())
				? { score: 0, matches: null }
				: null;
		},
	};
});

import { EmojiSuggest } from "../src/suggester";
import type { CustomEmojiEntry, EmojiHost } from "../src/types";

interface Handler {
	key: string | null;
	func: (event: { preventDefault: () => void }) => unknown;
	cesGrid?: boolean;
}

function makeEntry(index: number): CustomEmojiEntry {
	return {
		kind: "custom",
		path: `col/emoji-${index}.webp`,
		src: `app://emoji-${index}`,
		displayName: `emoji-${index}`,
		aliases: [`emoji-${index}`],
		collection: "Test",
		collectionSlug: "test",
	};
}

function makeHost(entries: CustomEmojiEntry[]): EmojiHost {
	const createEmojiImg = () => ({ addClass: () => {}, alt: "" }) as unknown as HTMLImageElement;
	return {
		app: {} as never,
		settings: {
			folderPath: "emojis",
			imageHeight: "28px",
			enableSuggester: true,
			editingRenderMode: "always",
			animation: "never",
			defaultSkinTone: 0,
		},
		registry: { entries, customByShortcode: new Map(entries.map((e) => [e.displayName, e])) },
		getEmoji: () => undefined,
		createEmojiImg,
	};
}

function makeFakeElement() {
	return {
		parentElement: null as unknown,
		title: "",
		style: {} as Record<string, string>,
		classes: new Set<string>(),
		addClass: function (cls: string) {
			this.classes.add(cls);
		},
		setAttr: () => {},
		addEventListener: () => {},
		appendChild: () => {},
		createSpan: () => ({}),
	};
}

describe("EmojiSuggest: навигация по сетке и вставка", () => {
	let host: EmojiHost;
	let entries: CustomEmojiEntry[];
	let suggest: EmojiSuggest;
	let editor: { replaceRange: ReturnType<typeof vi.fn>; setCursor: ReturnType<typeof vi.fn> };
	let scope: { keys: Handler[] };
	let native: { selectedItem: number; setSelectedItem: (index: number) => void };

	beforeEach(() => {
		entries = Array.from({ length: 16 }, (_, i) => makeEntry(i));
		host = makeHost(entries);
		suggest = new EmojiSuggest(host);
		editor = { replaceRange: vi.fn(), setCursor: vi.fn() };

		(suggest as unknown as { context: unknown }).context = {
			editor,
			start: { line: 0, ch: 0 },
			end: { line: 0, ch: 6 },
			query: "emoji",
		};

		(suggest as unknown as { entries: CustomEmojiEntry[] }).entries = entries;

		suggest.renderSuggestion(entries[0], makeFakeElement() as unknown as HTMLElement);

		scope = (suggest as unknown as { scope: { keys: Handler[] } }).scope;
		native = (suggest as unknown as { suggestions: { selectedItem: number; setSelectedItem: (i: number) => void } })
			.suggestions;
	});

	function press(key: string): void {
		const handler = scope.keys.find((h) => h.key === key);
		expect(handler, `обработчик ${key} должен быть зарегистрирован`).toBeDefined();
		handler!.func({ preventDefault: () => {} });
	}

	it("снимает штатные ArrowUp/ArrowDown и оставляет Enter", () => {
		// Штатные обработчики были зарегистрированы в конструкторе, наши — поверх.
		const keys = scope.keys.map((h) => h.key);
		expect(keys.filter((k) => k === "ArrowDown")).toHaveLength(1); // только наш
		expect(keys.filter((k) => k === "ArrowUp")).toHaveLength(1); // только наш
		expect(keys).toContain("Enter"); // штатный Enter остаётся
	});

	it("ArrowDown двигает выбранный индекс на ряд вниз, а не на соседа справа", () => {
		press("ArrowDown");
		expect(native.selectedItem).toBe(8);
	});

	it("вставка идёт по выбранной записи", () => {
		press("ArrowDown");
		expect(native.selectedItem).toBe(8);

		suggest.selectSuggestion(entries[8], {} as MouseEvent);

		expect(editor.replaceRange).toHaveBeenCalledTimes(1);
		expect(editor.replaceRange).toHaveBeenCalledWith(
			":emoji-8: ",
			{ line: 0, ch: 0 },
			{ line: 0, ch: 6 },
		);
	});

	it("стандартный эмодзи вставляет сам символ", () => {
		const standard = {
			kind: "standard",
			char: "✝",
			displayName: "cross",
			aliases: ["крест"],
			collection: "Standard",
		};
		suggest.selectSuggestion(standard as never, {} as MouseEvent);

		expect(editor.replaceRange).toHaveBeenCalledWith("✝", { line: 0, ch: 0 }, { line: 0, ch: 6 });
	});

	it("вставляет тон кожи по умолчанию", () => {
		const standard = {
			kind: "standard",
			char: "👍",
			displayName: "+1",
			aliases: ["like"],
			collection: "Standard",
			skinTones: ["👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"],
		};
		host.settings.defaultSkinTone = 2;
		suggest.selectSuggestion(standard as never, {} as MouseEvent);

		expect(editor.replaceRange).toHaveBeenCalledWith("👍🏼", { line: 0, ch: 0 }, { line: 0, ch: 6 });
	});

	it("каомодзи вставляется с экранированием Markdown", () => {
		const kaomoji = {
			kind: "standard",
			char: "(*^▽^*)",
			displayName: "grin",
			aliases: ["grin"],
			collection: "Радость",
			wide: true,
		};

		suggest.selectSuggestion(kaomoji as never, {} as MouseEvent);

		expect(editor.replaceRange).toHaveBeenCalledWith(
			"(\\*^▽^\\*)",
			{ line: 0, ch: 0 },
			{ line: 0, ch: 6 },
		);
	});

	it("помечает каомодзи широкой ячейкой", () => {
		const element = makeFakeElement();
		const kaomoji = {
			kind: "standard",
			char: "(＾▽＾)",
			displayName: "happy",
			aliases: ["радость"],
			collection: "Радость",
			wide: true,
		};

		suggest.renderSuggestion(kaomoji as never, element as unknown as HTMLElement);

		expect(element.classes.has("ces-emoji-wide")).toBe(true);
		expect(element.style.gridColumn).toBe("span 1");
	});

	it("стрелка вниз учитывает ширину каомодзи", () => {
		const wideEntries = Array.from({ length: 8 }, (_, i) => ({
			kind: "standard" as const,
			char: `(^_^)${i}`,
			displayName: `kaomoji-${i}`,
			aliases: [`kaomoji-${i}`],
			collection: "Радость",
			wide: true,
		}));
		(suggest as unknown as { entries: typeof wideEntries }).entries = wideEntries;
		native.selectedItem = 0;

		press("ArrowDown");

		// Короткие каомодзи занимают по две колонки: в ряду четыре, вниз идёт пятая.
		expect(native.selectedItem).toBe(4);
	});
});
