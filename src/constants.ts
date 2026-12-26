import kaomojiData from "./data/kaomoji.json";
import type { CustomEmojiSettings } from "./types";

interface KaomojiDefaultsFile {
	defaultEnabled: string[];
	collections: Array<{ symbols: Array<{ char: string; name: string }> }>;
}

const kaomojiDefaults = kaomojiData as KaomojiDefaultsFile;
const defaultEnabledKaomoji = new Set(kaomojiDefaults.defaultEnabled);

/** По умолчанию включены только ходовые каомодзи — по 1–2 на коллекцию. */
export const DEFAULT_DISABLED_KAOMOJI = kaomojiDefaults.collections
	.flatMap((collection) => collection.symbols)
	.filter((symbol) => !defaultEnabledKaomoji.has(symbol.name))
	.map((symbol) => symbol.char);

export const DEFAULT_SETTINGS: CustomEmojiSettings = {
	folderPath: "emoji_collections",
	imageHeight: "28px",
	enableSuggester: true,
	// В source mode текст :shortcode: виден; в Live Preview — картинка.
	// Reading mode рендерит всегда, независимо от этой настройки.
	editingRenderMode: "livePreview",
	// По умолчанию эмодзи статичны; анимация — по настройке.
	animation: "never",
	enableKaomoji: true,
	customKaomoji: [],
	disabledKaomoji: [...DEFAULT_DISABLED_KAOMOJI],
	kaomojiDefaultsApplied: false,
	defaultSkinTone: 0,
};

export const IMAGE_EXTENSIONS = new Set(["png", "gif", "jpg", "jpeg", "webp", "svg", "avif"]);

// Только буквы, цифры, подчёркивание, плюс и дефис. Кириллица — в алиасах.
export const SHORTCODE_RE = /:([a-zA-Z0-9_+-]+):/g;

export const EMOJI_INDEX_FILE = "index.json";

/** Сколько эмодзи в ряду — столько же колонок в CSS-сетке. */
export const EMOJI_GRID_COLUMNS = 8;

/** Максимум колонок для каомодзи в подсказках. */
export const KAOMOJI_SUGGEST_SPAN = 4;

/** Максимум колонок для каомодзи в пикере. */
export const KAOMOJI_PICKER_SPAN = 3;

/** Сколько знаков каомодзи помещается в одну колонку подсказок. */
export const KAOMOJI_SUGGEST_CHARS_PER_SPAN = 5;

/** Сколько знаков каомодзи помещается в одну колонку пикера. */
export const KAOMOJI_PICKER_CHARS_PER_SPAN = 6;

/** Максимальная длина каомодзи: длиннее не влезает в ячейку сетки. */
export const KAOMOJI_MAX_LENGTH = 18;

/** Коллекция для каомодзи, добавленных пользователем. */
export const CUSTOM_KAOMOJI_COLLECTION = "Мои каомодзи";

export const STANDARD_COLLECTION = "Standard";
