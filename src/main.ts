import { MarkdownView, Notice, Plugin, normalizePath } from "obsidian";
import type { EditorView } from "@codemirror/view";
import { DEFAULT_DISABLED_KAOMOJI, DEFAULT_SETTINGS, SHORTCODE_RE } from "./constants";
import { buildEditorExtension, forceRefreshEffect } from "./editor";
import { normalizeCustomKaomoji, normalizeDisabledKaomoji } from "./kaomoji";
import { EmojiPickerModal } from "./picker";
import { loadRegistry } from "./registry";
import { CustomEmojiSettingTab } from "./settings";
import { normalizeSkinTone } from "./skin-tone";
import { EmojiSuggest } from "./suggester";
import type { CustomEmojiEntry, CustomEmojiSettings, EmojiHost, EmojiRegistry } from "./types";

type EditorWithCodeMirror = { cm?: EditorView };

function mimeType(path: string): string {
	const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
	if (extension === "png") return "image/png";
	if (extension === "gif") return "image/gif";
	if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
	return "image/webp";
}

export default class CustomEmojiPlugin extends Plugin implements EmojiHost {
	override settings: CustomEmojiSettings = { ...DEFAULT_SETTINGS };
	registry: EmojiRegistry = { entries: [], customByShortcode: new Map() };

	private refreshTimer: ReturnType<typeof setTimeout> | null = null;
	/** Статичные первые кадры анимированных эмодзи: URL картинки -> data URL. */
	private readonly stills = new Map<string, string>();

	override async onload(): Promise<void> {
		await this.loadSettings();

		await this.ensureEmojiFolder();
		await this.refreshEmojiRegistry();
		this.applyStyleVars();

		// На случай, если папка коллекций была недоступна или ещё не синхронизирована.
		this.app.workspace.onLayoutReady(() => {
			void this.refreshEmojiRegistry().then(() => this.refreshOpenViews());
		});

		this.registerEvent(
			this.app.vault.on("create", (file) => {
				if (this.isUnderEmojiFolder(file.path)) this.scheduleRefresh();
			}),
		);
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				if (this.isUnderEmojiFolder(file.path)) this.scheduleRefresh();
			}),
		);
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				if (this.isUnderEmojiFolder(file.path) || this.isUnderEmojiFolder(oldPath)) {
					this.scheduleRefresh();
				}
			}),
		);
		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				if (this.isUnderEmojiFolder(file.path)) this.scheduleRefresh();
			}),
		);

		this.addCommand({
			id: "refresh-custom-emojis",
			name: "Refresh custom emojis",
			callback: async () => {
				await this.refreshEmojiRegistry();
				this.refreshOpenViews();
				new Notice(`Custom emojis refreshed (${this.registry.customByShortcode.size} found)`);
			},
		});

		const openPicker = async () => {
			// Заодно подхватываем коллекции, появившиеся после запуска Obsidian.
			await this.refreshEmojiRegistry();
			new EmojiPickerModal(this.app, this).open();
		};
		this.addCommand({ id: "insert-emoji", name: "Insert emoji", callback: openPicker });
		this.addRibbonIcon("smile", "Insert emoji", () => void openPicker());

		this.registerMarkdownPostProcessor((el) => this.postProcessReadingView(el));
		this.registerEditorExtension(buildEditorExtension(this));
		this.registerEditorSuggest(new EmojiSuggest(this));
		this.addSettingTab(new CustomEmojiSettingTab(this.app, this));
	}

	override onunload(): void {
		if (this.refreshTimer) clearTimeout(this.refreshTimer);
		document.documentElement.style.removeProperty("--ces-emoji-height");
	}

	async loadSettings(): Promise<void> {
		const data = (await this.loadData()) as Partial<CustomEmojiSettings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data ?? {});
		this.settings.customKaomoji = normalizeCustomKaomoji(this.settings.customKaomoji);

		// У старых установок умолчания ещё не применены: оставляем 1–2 ходовых
		// каомодзи на коллекцию, остальные прячем.
		if (!this.settings.kaomojiDefaultsApplied) {
			this.settings.disabledKaomoji = [...DEFAULT_DISABLED_KAOMOJI];
			this.settings.kaomojiDefaultsApplied = true;
			await this.saveData(this.settings);
		}

		this.settings.disabledKaomoji = normalizeDisabledKaomoji(this.settings.disabledKaomoji);
		this.settings.defaultSkinTone = normalizeSkinTone(this.settings.defaultSkinTone);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		await this.buildStills();
		this.applyStyleVars();
		this.refreshOpenViews();
	}

	applyStyleVars(): void {
		document.documentElement.style.setProperty("--ces-emoji-height", this.settings.imageHeight);
	}

	async ensureEmojiFolder(): Promise<void> {
		const path = normalizePath(this.settings.folderPath);
		if (!this.app.vault.getAbstractFileByPath(path)) {
			try {
				await this.app.vault.createFolder(path);
			} catch {
				// Папка уже существует или её создал кто-то другой.
			}
		}
	}

	isUnderEmojiFolder(path: string): boolean {
		const folder = normalizePath(this.settings.folderPath);
		return path === folder || path.startsWith(folder + "/");
	}

	scheduleRefresh(): void {
		// Debounce, чтобы массовый импорт не вызывал пересканирование на каждый файл.
		if (this.refreshTimer) clearTimeout(this.refreshTimer);
		this.refreshTimer = setTimeout(async () => {
			await this.refreshEmojiRegistry();
			this.refreshOpenViews();
		}, 200);
	}

	async refreshEmojiRegistry(): Promise<void> {
		try {
			this.registry = await loadRegistry(this.app, this.settings.folderPath, {
				includeKaomoji: this.settings.enableKaomoji,
				customKaomoji: this.settings.customKaomoji,
				disabledKaomoji: this.settings.disabledKaomoji,
			});
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(message);
			console.error(error);
			return;
		}

		await this.buildStills();

		if (this.registry.customByShortcode.size === 0) {
			console.warn(
				`Custom emojis: в папке ${this.settings.folderPath} не найдено ни одной коллекции с index.json`,
			);
		}
	}

	getEmoji(name: string): CustomEmojiEntry | undefined {
		return this.registry.customByShortcode.get(name);
	}

	/**
	 * Первый кадр анимированного WebP считаем сами: исходные файлы коллекций
	 * не трогаем. Результат кэшируется в памяти и живёт до перезагрузки.
	 */
	private async buildStills(): Promise<void> {
		if (this.settings.animation === "always") return;
		if (typeof createImageBitmap !== "function") return;

		for (const entry of this.registry.entries) {
			if (entry.kind !== "custom" || !entry.animated) continue;
			if (this.stills.has(entry.src)) continue;

			try {
				const buffer = await this.app.vault.adapter.readBinary(entry.path);
				const bitmap = await createImageBitmap(new Blob([buffer], { type: mimeType(entry.path) }));
				const canvas = document.createElement("canvas");
				canvas.width = bitmap.width;
				canvas.height = bitmap.height;

				const context = canvas.getContext("2d");
				if (!context) {
					bitmap.close();
					continue;
				}

				context.drawImage(bitmap, 0, 0);
				bitmap.close();
				this.stills.set(entry.src, canvas.toDataURL("image/webp"));
			} catch (error) {
				console.warn(`Custom emojis: не удалось получить статичный кадр ${entry.path}`, error);
			}
		}
	}

	createEmojiImg(emoji: CustomEmojiEntry): HTMLImageElement {
		const img = document.createElement("img");
		img.className = "ces-emoji";
		if (emoji.monochrome) img.addClass(`is-mono-${emoji.monochrome}`);

		const mode = this.settings.animation;
		const still = this.stills.get(emoji.src);
		img.src = mode !== "always" && still ? still : emoji.src;

		if (mode === "hover" && still) {
			img.addEventListener("mouseenter", () => {
				img.src = emoji.src;
			});
			img.addEventListener("mouseleave", () => {
				img.src = still;
			});
		}

		img.alt = `:${emoji.displayName}:`;
		img.title = emoji.displayName;
		img.loading = "lazy";
		return img;
	}

	// Отправляет no-op транзакцию во все открытые редакторы, чтобы декорации
	// пересобрались сразу, не дожидаясь следующего изменения документа.
	refreshOpenViews(): void {
		this.app.workspace.getLeavesOfType("markdown").forEach((leaf) => {
			const view = leaf.view;
			if (!(view instanceof MarkdownView)) return;

			const cm = (view.editor as unknown as EditorWithCodeMirror).cm;
			if (cm) cm.dispatch({ effects: forceRefreshEffect.of(null) });
		});
	}

	postProcessReadingView(el: HTMLElement): void {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
			acceptNode: (node: Node) => {
				let parent = node.parentElement;
				while (parent && parent !== el) {
					if (parent.tagName === "CODE" || parent.tagName === "PRE") {
						return NodeFilter.FILTER_REJECT;
					}
					parent = parent.parentElement;
				}
				return NodeFilter.FILTER_ACCEPT;
			},
		});

		const nodes: Text[] = [];
		let current: Node | null;
		while ((current = walker.nextNode())) nodes.push(current as Text);

		for (const node of nodes) {
			const text = node.nodeValue;
			if (!text || !text.includes(":")) continue;

			SHORTCODE_RE.lastIndex = 0;
			let match: RegExpExecArray | null;
			let lastIndex = 0;
			let hasMatch = false;
			const frag = document.createDocumentFragment();

			while ((match = SHORTCODE_RE.exec(text))) {
				const emoji = this.getEmoji(match[1]);
				if (!emoji) continue;
				hasMatch = true;
				if (match.index > lastIndex) {
					frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
				}
				frag.appendChild(this.createReadingEmoji(emoji));
				lastIndex = SHORTCODE_RE.lastIndex;
			}

			if (!hasMatch) continue;
			if (lastIndex < text.length) {
				frag.appendChild(document.createTextNode(text.slice(lastIndex)));
			}
			node.parentNode?.replaceChild(frag, node);
		}
	}

	/**
	 * Эмодзи в режиме чтения: <span> с фоном-картинкой и невидимым, но выделяемым
	 * текстом `:shortcode:`. Так копирование и средняя кнопка дают текст, а не URL.
	 */
	createReadingEmoji(emoji: CustomEmojiEntry): HTMLSpanElement {
		const span = document.createElement("span");
		span.className = "ces-emoji ces-emoji-reading";
		if (emoji.monochrome) span.addClass(`is-mono-${emoji.monochrome}`);

		span.textContent = `:${emoji.displayName}:`;

		const mode = this.settings.animation;
		const still = this.stills.get(emoji.src);
		const src = mode !== "always" && still ? still : emoji.src;
		span.style.backgroundImage = `url("${src}")`;

		if (mode === "hover" && still) {
			span.addEventListener("mouseenter", () => {
				span.style.backgroundImage = `url("${emoji.src}")`;
			});
			span.addEventListener("mouseleave", () => {
				span.style.backgroundImage = `url("${still}")`;
			});
		}

		return span;
	}
}
