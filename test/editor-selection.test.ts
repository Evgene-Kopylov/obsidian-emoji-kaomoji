import { describe, expect, it } from "vitest";
import { isRangeActive, type TextRange } from "../src/editor-selection";

function cursor(head: number): TextRange {
	return { empty: true, from: head, to: head, head };
}

function selection(from: number, to: number): TextRange {
	return { empty: false, from, to, head: to };
}

// Диапазон короткода `:cat_face:` — позиции 0..10 (включительно).
const FROM = 0;
const TO = 10;

describe("isRangeActive", () => {
	it("курсор внутри диапазона — активен", () => {
		expect(isRangeActive([cursor(1)], FROM, TO)).toBe(true);
		expect(isRangeActive([cursor(5)], FROM, TO)).toBe(true);
	});

	it("курсор на границе диапазона — активен", () => {
		expect(isRangeActive([cursor(FROM)], FROM, TO)).toBe(true);
		expect(isRangeActive([cursor(TO)], FROM, TO)).toBe(true);
	});

	it("курсор вне диапазона — не активен", () => {
		expect(isRangeActive([cursor(FROM - 1)], FROM, TO)).toBe(false);
		expect(isRangeActive([cursor(TO + 1)], FROM, TO)).toBe(false);
	});

	it("выделение, пересекающее диапазон — активно", () => {
		expect(isRangeActive([selection(5, 15)], FROM, TO)).toBe(true);
		expect(isRangeActive([selection(-3, 3)], FROM, TO)).toBe(true);
		expect(isRangeActive([selection(0, 10)], FROM, TO)).toBe(true);
	});

	it("выделение вне диапазона — не активно", () => {
		expect(isRangeActive([selection(11, 20)], FROM, TO)).toBe(false);
		expect(isRangeActive([selection(-5, -1)], FROM, TO)).toBe(false);
	});
});
