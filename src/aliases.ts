import enAliases from "./data/lang/en.json";
import ruAliases from "./data/lang/ru.json";

export type AliasLibrary = "standard-emoji" | "text-symbols" | "kaomoji";

export type AliasLanguageFile = Record<AliasLibrary, Record<string, string[]>>;

const ALIAS_FILES: AliasLanguageFile[] = [
	enAliases as AliasLanguageFile,
	ruAliases as AliasLanguageFile,
];

/** Алиасы записи на всех языках: сначала английские, потом русские. */
export function aliasesFor(library: AliasLibrary, name: string): string[] {
	const aliases: string[] = [];
	for (const file of ALIAS_FILES) {
		aliases.push(...(file[library][name] ?? []));
	}
	return [...new Set(aliases)];
}
