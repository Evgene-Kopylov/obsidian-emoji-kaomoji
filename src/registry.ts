import { normalizePath, type App } from "obsidian";
import { aliasesFor, type AliasLibrary } from "./aliases";
import kaomojiData from "./data/kaomoji.json";
import standardData from "./data/standard-emoji.json";
import textSymbols from "./data/text-symbols.json";
import {
	CUSTOM_KAOMOJI_COLLECTION,
	EMOJI_INDEX_FILE,
	IMAGE_EXTENSIONS,
	STANDARD_COLLECTION,
} from "./constants";
import { disambiguateShortcodes, slugify } from "./shortcode";
import type {
	CustomEmojiEntry,
	CustomKaomoji,
	EmojiEntry,
	EmojiIndexEntry,
	EmojiIndexFile,
	EmojiRegistry,
	MonochromeTone,
	StandardEmojiEntry,
} from "./types";

interface StandardIndexFile {
	emojis: Array<{ emoji: string; name: string; skinTones?: string[] }>;
}

interface TextSymbolsFile {
	collections: Array<{
		title: string;
		symbols: Array<{ char: string; name: string }>;
	}>;
}

function buildStandardEntries(): StandardEmojiEntry[] {
	return (standardData as StandardIndexFile).emojis.map((entry) => ({
		kind: "standard",
		char: entry.emoji,
		displayName: entry.name,
		aliases: aliasesFor("standard-emoji", entry.name),
		collection: STANDARD_COLLECTION,
		skinTones: entry.skinTones,
	}));
}

/** Текстовые библиотеки (символы Unicode и каомодзи) — по коллекциям. */
function buildTextEntries(
	data: TextSymbolsFile,
	library: AliasLibrary,
	wide = false,
): StandardEmojiEntry[] {
	const result: StandardEmojiEntry[] = [];
	for (const collection of data.collections) {
		for (const symbol of collection.symbols) {
			result.push({
				kind: "standard",
				char: symbol.char,
				displayName: symbol.name,
				aliases: aliasesFor(library, symbol.name),
				collection: collection.title,
				wide: wide || undefined,
			});
		}
	}
	return result;
}

function buildCustomKaomojiEntries(items: CustomKaomoji[]): StandardEmojiEntry[] {
	return items.map((item) => ({
		kind: "standard",
		char: item.char,
		displayName: item.aliases[0] ?? item.char,
		aliases: item.aliases,
		collection: CUSTOM_KAOMOJI_COLLECTION,
		wide: true,
	}));
}

function normalizeAliases(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value
		.filter((alias): alias is string => typeof alias === "string" && alias.trim().length > 0)
		.map((alias) => alias.trim());
}

function parseTone(value: unknown): MonochromeTone | undefined {
	return value === "black" || value === "white" || value === "none" ? value : undefined;
}

function resolveTone(
	entryTone: unknown,
	collectionTone: MonochromeTone | undefined,
): MonochromeTone | undefined {
	const tone = parseTone(entryTone) ?? collectionTone;
	return tone === "none" ? undefined : tone;
}

function dirName(path: string): string {
	const index = path.lastIndexOf("/");
	return index === -1 ? "" : path.slice(0, index);
}

function baseName(path: string): string {
	const index = path.lastIndexOf("/");
	return index === -1 ? path : path.slice(index + 1);
}

function extensionOf(path: string): string {
	const name = baseName(path);
	const dot = name.lastIndexOf(".");
	return dot === -1 ? "" : name.slice(dot + 1);
}

/**
 * Список файлов папки напрямую с диска, минуя индекс хранилища.
 * Так коллекции видны даже если Obsidian ещё не проиндексировал папку
 * (симлинк, большой vault, только что скопированные файлы).
 */
async function listFilesRecursive(app: App, folder: string): Promise<string[]> {
	const adapter = app.vault.adapter;
	const files: string[] = [];
	const queue = [folder];

	while (queue.length > 0) {
		const current = queue.shift();
		if (!current) break;

		let listed;
		try {
			listed = await adapter.list(current);
		} catch {
			continue;
		}

		files.push(...listed.files);
		queue.push(...listed.folders);
	}

	return files;
}

async function loadCustomEntries(app: App, folder: string): Promise<CustomEmojiEntry[]> {
	const adapter = app.vault.adapter;
	const files = await listFilesRecursive(app, folder);
	const images = new Set(files.filter((path) => IMAGE_EXTENSIONS.has(extensionOf(path).toLowerCase())));
	const indexFiles = files.filter((path) => baseName(path) === EMOJI_INDEX_FILE).sort();
	const indexedDirs = new Set<string>();
	const usedSlugs = new Set<string>();
	const entries: CustomEmojiEntry[] = [];

	for (const indexPath of indexFiles) {
		const dir = dirName(indexPath);
		indexedDirs.add(dir);

		const data = JSON.parse(await adapter.read(indexPath)) as EmojiIndexFile;
		const indexEntries: EmojiIndexEntry[] = Array.isArray(data.emojis) ? data.emojis : [];
		const collectionTone = parseTone(data.monochrome);
		const collectionSlug = slugify(data.short_name || baseName(dir));

		if (usedSlugs.has(collectionSlug)) {
			throw new Error(`Custom emojis: одинаковый слаг коллекции «${collectionSlug}» — коллекция ${dir}`);
		}
		usedSlugs.add(collectionSlug);

		for (const entry of indexEntries) {
			if (!entry || typeof entry.file !== "string") continue;

			const path = normalizePath(dir ? `${dir}/${entry.file}` : entry.file);
			if (!images.has(path)) {
				throw new Error(`Custom emojis: индекс ссылается на отсутствующий файл ${path}`);
			}

			entries.push({
				kind: "custom",
				path,
				src: adapter.getResourcePath(path),
				animated: entry.animated === true,
				displayName: baseName(path).replace(/\.[^.]+$/, ""),
				aliases: normalizeAliases(entry.aliases),
				collection: data.title || data.short_name || baseName(dir),
				collectionSlug,
				monochrome: resolveTone(entry.monochrome, collectionTone),
			});
		}
	}

	// Коллекция без индекса не загружается: индекс обязателен.
	const dirsWithImages = new Set<string>();
	for (const path of images) {
		const dir = dirName(path);
		if (dir && dir !== folder) dirsWithImages.add(dir);
	}
	for (const dir of dirsWithImages) {
		if (indexedDirs.has(dir)) continue;
		console.warn(`Custom emojis: в коллекции ${dir} нет ${EMOJI_INDEX_FILE} — коллекция пропущена`);
	}

	return entries;
}

/**
 * Реестр = стандартные эмодзи из локального индекса + кастомные из коллекций.
 * Кастомные попадают в реестр только через index.json.
 */
export interface RegistryOptions {
	/** Показывать встроенные и добавленные каомодзи. */
	includeKaomoji?: boolean;
	customKaomoji?: CustomKaomoji[];
	/** Символы встроенных каомодзи, которые нужно скрыть. */
	disabledKaomoji?: string[];
}

export async function loadRegistry(
	app: App,
	folderPath: string,
	options: RegistryOptions = {},
): Promise<EmojiRegistry> {
	const { includeKaomoji = true, customKaomoji = [], disabledKaomoji = [] } = options;
	const folder = normalizePath(folderPath);
	const customEntries = await loadCustomEntries(app, folder);

	const uniqueCustom = disambiguateShortcodes(customEntries);
	const customByShortcode = new Map(uniqueCustom.map((entry) => [entry.displayName, entry]));

	const disabled = new Set(disabledKaomoji);
	const builtInKaomoji = buildTextEntries(
		kaomojiData as TextSymbolsFile,
		"kaomoji",
		true,
	).filter((entry) => !disabled.has(entry.char));
	const kaomojiEntries = includeKaomoji
		? [...builtInKaomoji, ...buildCustomKaomojiEntries(customKaomoji)]
		: [];

	const entries: EmojiEntry[] = [
		...buildStandardEntries(),
		...buildTextEntries(textSymbols as TextSymbolsFile, "text-symbols"),
		...kaomojiEntries,
		...uniqueCustom,
	];
	return { entries, customByShortcode };
}
