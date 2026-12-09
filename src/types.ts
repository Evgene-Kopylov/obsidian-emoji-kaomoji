import type { App } from "obsidian";

export type EditingRenderMode = "always" | "livePreview" | "never";

/** Когда проигрывать анимацию эмодзи. По умолчанию — никогда. */
export type AnimationMode = "never" | "hover" | "always";

/** Тон монохромной картинки: её инвертируем в противоположной теме. */
export type MonochromeTone = "black" | "white" | "none";

export interface CustomEmojiSettings {
	folderPath: string;
	imageHeight: string;
	enableSuggester: boolean;
	editingRenderMode: EditingRenderMode;
	animation: AnimationMode;
}

interface EmojiEntryBase {
	/** Каноническое имя: имя файла у кастомных, shortcode или имя записи у стандартных. */
	displayName: string;
	/** Единственный источник поиска. */
	aliases: string[];
	/** Заголовок коллекции или "Standard". */
	collection: string;
}

export interface CustomEmojiEntry extends EmojiEntryBase {
	kind: "custom";
	/** Путь файла внутри хранилища. */
	path: string;
	/** Готовый URL картинки (adapter.getResourcePath). */
	src: string;
	/** ASCII-слаг коллекции: нужен для уникальности shortcode при коллизиях basename. */
	collectionSlug: string;
	/** Файл анимирован: первый кадр считается в рантайме. */
	animated?: boolean;
	/** Если задан, в противоположной теме картинка инвертируется. */
	monochrome?: MonochromeTone;
}

export interface StandardEmojiEntry extends EmojiEntryBase {
	kind: "standard";
	char: string;
	/** Многосимвольный текстовый смайлик: в сетке занимает несколько колонок. */
	wide?: boolean;
}

export type EmojiEntry = CustomEmojiEntry | StandardEmojiEntry;
export type EmojiSuggestion = EmojiEntry & { matchedAlias?: string };

export interface EmojiIndexEntry {
	file: string;
	aliases?: string[];
	monochrome?: MonochromeTone;
	/** Анимированный WebP: плагин по умолчанию показывает первый кадр. */
	animated?: boolean;
}

export interface EmojiIndexFile {
	version?: number;
	short_name?: string;
	title?: string;
	/** Тон для всей коллекции; отдельная запись может его переопределить. */
	monochrome?: MonochromeTone;
	emojis?: EmojiIndexEntry[];
}

export interface EmojiRegistry {
	entries: EmojiEntry[];
	/** Для рендера `:shortcode:` подходят только кастомные картинки. */
	customByShortcode: Map<string, CustomEmojiEntry>;
}

/**
 * Часть плагина, которая нужна поиску, рендеру и пикеру. Позволяет не тянуть
 * класс плагина в модули с UI.
 */
export interface EmojiHost {
	app: App;
	settings: CustomEmojiSettings;
	registry: EmojiRegistry;
	getEmoji(name: string): CustomEmojiEntry | undefined;
	createEmojiImg(emoji: CustomEmojiEntry): HTMLImageElement;
}
