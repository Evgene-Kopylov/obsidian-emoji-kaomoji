import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DATA_DIR = fileURLToPath(new URL("../src/data", import.meta.url));

describe("JSON-данные", () => {
	const files = [DATA_DIR, join(DATA_DIR, "lang")].flatMap((dir) =>
		readdirSync(dir)
			.filter((name) => name.endsWith(".json"))
			.map((name) => ({ name: dir === DATA_DIR ? name : `lang/${name}`, path: join(dir, name) })),
	);

	for (const { name: file, path } of files) {
		it(`${file} остаётся человекочитаемым`, () => {
			const text = readFileSync(path, "utf8");
			let parsed: unknown;
			expect(() => {
				parsed = JSON.parse(text);
			}).not.toThrow();

			expect(text.endsWith("\n")).toBe(true);
			expect(text).toBe(`${JSON.stringify(parsed, null, 2)}\n`);
		});
	}
});
