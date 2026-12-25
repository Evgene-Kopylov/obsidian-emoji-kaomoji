/**
 * Собирает src/data/standard-emoji.json из emojibase-data (MIT).
 * Запуск: node tools/build_standard_index.mjs
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const en = require("emojibase-data/en/data.json");
const ru = require("emojibase-data/ru/data.json");
const shortcodes = require("emojibase-data/en/shortcodes/emojibase.json");

const ruByHex = new Map(ru.map((entry) => [entry.hexcode, entry]));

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

	const aliases = new Set();
	addAlias(aliases, entry.label);
	for (const tag of entry.tags ?? []) addAlias(aliases, tag);

	const rawNames = shortcodes[entry.hexcode];
	const names = Array.isArray(rawNames) ? rawNames : rawNames ? [rawNames] : [];
	for (const name of names) addAlias(aliases, name);

	const russian = ruByHex.get(entry.hexcode);
	if (russian) {
		addAlias(aliases, russian.label);
		for (const tag of russian.tags ?? []) addAlias(aliases, tag);
	}

	const name = (names[0] ?? entry.hexcode).toLowerCase();
	if (aliases.size === 0) aliases.add(name);

	const record = { emoji: entry.emoji, name, aliases: [...aliases] };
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

const aliasesCount = emojis.reduce((sum, entry) => sum + entry.aliases.length, 0);
console.log(`emoji: ${emojis.length}, aliases: ${aliasesCount}`);
