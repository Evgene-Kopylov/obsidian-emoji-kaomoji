import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DATA_DIR = fileURLToPath(new URL("../src/data", import.meta.url));

describe("JSON-данные", () => {
	const files = readdirSync(DATA_DIR)
		.filter((name) => name.endsWith(".json"))
		.sort();

	for (const file of files) {
		it(`${file} остаётся человекочитаемым`, () => {
			const text = readFileSync(join(DATA_DIR, file), "utf8");
			let parsed: unknown;
			expect(() => {
				parsed = JSON.parse(text);
			}).not.toThrow();

			expect(text.endsWith("\n")).toBe(true);
			expect(text).toBe(`${JSON.stringify(parsed, null, 2)}\n`);
		});
	}
});
