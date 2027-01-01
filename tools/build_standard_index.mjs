/**
 * Собирает src/data/standard-emoji.json из emojibase-data (MIT).
 * Запуск: node tools/build_standard_index.mjs
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const en = require("emojibase-data/en/data.json");
const ru = require("emojibase-data/ru/data.json");
const shortcodes = require("emojibase-data/en/shortcodes/emojibase.json");

const LANG_EN_PATH = "src/data/lang/en.json";
const LANG_RU_PATH = "src/data/lang/ru.json";

const ruByHex = new Map(ru.map((entry) => [entry.hexcode, entry]));

function readLang(path) {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return { "standard-emoji": {}, "text-symbols": {}, kaomoji: {} };
	}
}

function clean(value) {
	if (typeof value !== "string") return "";
	return value
		.toLowerCase()
		.normalize("NFC")
		.replace(/[^\p{L}\p{N}_+\-\s]/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function addAlias(set, value) {
	const alias = clean(value);
	if (alias) set.add(alias);
}

const emojis = [];
const seen = new Set();
const langEn = readLang(LANG_EN_PATH);
const langRu = readLang(LANG_RU_PATH);
const savedEn = langEn["standard-emoji"] ?? {};
const savedRu = langRu["standard-emoji"] ?? {};
const enAliases = {};
const ruAliases = {};

const ordered = [...en].sort(
	(a, b) => (a.group ?? 0) - (b.group ?? 0) || (a.order ?? 0) - (b.order ?? 0),
);

for (const entry of ordered) {
	// group 2 — компоненты (тон кожи, цвет волос), в пикере не нужны.
	// Без group — региональные индикаторы A–Z, тоже не показываем.
	if (entry.group === 2 || entry.group === undefined || !entry.emoji || seen.has(entry.emoji)) {
		continue;
	}
	seen.add(entry.emoji);

	const rawNames = shortcodes[entry.hexcode];
	const names = Array.isArray(rawNames) ? rawNames : rawNames ? [rawNames] : [];
	const name = (names[0] ?? entry.hexcode).toLowerCase();

	const aliasesEn = new Set();
	addAlias(aliasesEn, entry.label);
	for (const tag of entry.tags ?? []) addAlias(aliasesEn, tag);
	for (const shortcode of names) addAlias(aliasesEn, shortcode);
	for (const alias of savedEn[name] ?? []) addAlias(aliasesEn, alias);
	if (aliasesEn.size === 0) aliasesEn.add(name);

	const aliasesRu = new Set();
	const russian = ruByHex.get(entry.hexcode);
	if (russian) {
		addAlias(aliasesRu, russian.label);
		for (const tag of russian.tags ?? []) addAlias(aliasesRu, tag);
	}
	for (const alias of savedRu[name] ?? []) addAlias(aliasesRu, alias);

	enAliases[name] = [...aliasesEn];
	ruAliases[name] = [...aliasesRu];

	const record = { emoji: entry.emoji, name };
	const skinTones = (entry.skins ?? [])
		.filter((skin) => skin.tone >= 1 && skin.tone <= 5)
		.sort((a, b) => a.tone - b.tone)
		.map((skin) => skin.emoji);
	if (skinTones.length === 5) record.skinTones = skinTones;

	emojis.push(record);
}

const data = {
	version: 1,
	source: "emojibase-data (MIT)",
	emojis,
};

mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/standard-emoji.json", `${JSON.stringify(data, null, 2)}\n`);

langEn["standard-emoji"] = enAliases;
langRu["standard-emoji"] = ruAliases;
mkdirSync("src/data/lang", { recursive: true });
writeFileSync(LANG_EN_PATH, `${JSON.stringify(langEn, null, 2)}\n`);
writeFileSync(LANG_RU_PATH, `${JSON.stringify(langRu, null, 2)}\n`);

const enCount = Object.values(enAliases).reduce((sum, list) => sum + list.length, 0);
const ruCount = Object.values(ruAliases).reduce((sum, list) => sum + list.length, 0);
console.log(`emoji: ${emojis.length}, en aliases: ${enCount}, ru aliases: ${ruCount}`);
