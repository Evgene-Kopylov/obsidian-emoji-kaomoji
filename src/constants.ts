import type { CustomEmojiSettings } from "./types";

export const DEFAULT_SETTINGS: CustomEmojiSettings = {
	folderPath: "emojis",
	imageHeight: "28px",
	enableSuggester: true,
	// В source mode текст :shortcode: виден; в Live Preview — картинка.
	// Reading mode рендерит всегда, независимо от этой настройки.
	editingRenderMode: "livePreview",
	// По умолчанию эмодзи статичны; анимация — по настройке.
	animation: "never",
};

export const IMAGE_EXTENSIONS = new Set(["png", "gif", "jpg", "jpeg", "webp", "svg", "avif"]);

// Только буквы, цифры, подчёркивание, плюс и дефис. Кириллица — в алиасах.
export const SHORTCODE_RE = /:([a-zA-Z0-9_+-]+):/g;

export const EMOJI_INDEX_FILE = "index.json";

/** Сколько эмодзи в ряду — столько же колонок в CSS-сетке. */
export const EMOJI_GRID_COLUMNS = 8;

/** Каомодзи в подсказках занимают половину ряда из 8 ячеек. */
export const KAOMOJI_SUGGEST_SPAN = 4;

/** Каомодзи в пикере занимают три ячейки из восьми. */
export const KAOMOJI_PICKER_SPAN = 3;

export const STANDARD_COLLECTION = "Standard";
