import { normalizePath, type App } from "obsidian";
import standardData from "./data/standard-emoji.json";
import { EMOJI_INDEX_FILE, IMAGE_EXTENSIONS, STANDARD_COLLECTION } from "./constants";
import { disambiguateShortcodes, slugify } from "./shortcode";
import type {
	CustomEmojiEntry,
	EmojiEntry,
	EmojiIndexEntry,
	EmojiIndexFile,
	EmojiRegistry,
	MonochromeTone,
	StandardEmojiEntry,
} from "./types";

interface StandardIndexFile {
	emojis: Array<{ emoji: string; name: string; aliases: string[] }>;
}

function buildStandardEntries(): StandardEmojiEntry[] {
	return (standardData as StandardIndexFile).emojis.map((entry) => ({
		kind: "standard",
		char: entry.emoji,
		displayName: entry.name,
		aliases: entry.aliases,
		collection: STANDARD_COLLECTION,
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
	const entries: CustomEmojiEntry[] = [];

	for (const indexPath of indexFiles) {
		const dir = dirName(indexPath);
		indexedDirs.add(dir);

		try {
			const data = JSON.parse(await adapter.read(indexPath)) as EmojiIndexFile;
			const indexEntries: EmojiIndexEntry[] = Array.isArray(data.emojis) ? data.emojis : [];
			const collectionTone = parseTone(data.monochrome);
			const collectionSlug = slugify(data.short_name || baseName(dir));

			for (const entry of indexEntries) {
				if (!entry || typeof entry.file !== "string") continue;

				const path = normalizePath(dir ? `${dir}/${entry.file}` : entry.file);
				if (!images.has(path)) {
					console.warn(`Custom emojis: индекс ссылается на отсутствующий файл ${path}`);
					continue;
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
		} catch (error) {
			console.warn(`Custom emojis: не удалось прочитать индекс ${indexPath}`, error);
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
export async function loadRegistry(app: App, folderPath: string): Promise<EmojiRegistry> {
	const folder = normalizePath(folderPath);
	const customEntries = await loadCustomEntries(app, folder);

	const { entries: uniqueCustom, collisions } = disambiguateShortcodes(customEntries);
	const customByShortcode = new Map(uniqueCustom.map((entry) => [entry.displayName, entry]));

	if (collisions.length > 0) {
		const preview = collisions.slice(0, 10).join(", ");
		const tail = collisions.length > 10 ? `, … всего ${collisions.length}` : "";
		console.warn(
			`Custom emojis: одинаковый shortcode в коллекциях — добавлен префикс коллекции: ${preview}${tail}`,
		);
	}

	const entries: EmojiEntry[] = [...buildStandardEntries(), ...uniqueCustom];
	return { entries, customByShortcode };
}
