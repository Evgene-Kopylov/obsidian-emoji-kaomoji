import { describe, expect, it } from "vitest";
import { gridDirection, moveGridIndex } from "../src/grid";

const COLS = 8;

describe("moveGridIndex: сетка 8 в ряд", () => {
	it("вниз уходит на целый ряд, а не на соседа справа", () => {
		// Это и есть баг: «вниз» раньше вставлял соседа справа (индекс 1).
		expect(moveGridIndex(0, "down", 32, COLS)).toBe(8);
	});

	it("вправо/влево двигают на одного соседа в ряду", () => {
		expect(moveGridIndex(0, "right", 32, COLS)).toBe(1);
		expect(moveGridIndex(1, "left", 32, COLS)).toBe(0);
	});

	it("вверх возвращает на ряд выше, в той же колонке", () => {
		expect(moveGridIndex(8, "up", 32, COLS)).toBe(0);
		expect(moveGridIndex(10, "up", 32, COLS)).toBe(2);
	});

	it("не выходит за верхний и левый край", () => {
		expect(moveGridIndex(0, "up", 32, COLS)).toBe(0);
		expect(moveGridIndex(0, "left", 32, COLS)).toBe(0);
		expect(moveGridIndex(8, "left", 32, COLS)).toBe(8); // колонка 0, нет переноса на прошлый ряд
	});

	it("не переносит вправо с конца ряда на следующий ряд", () => {
		expect(moveGridIndex(7, "right", 32, COLS)).toBe(7);
		expect(moveGridIndex(15, "right", 32, COLS)).toBe(15);
	});

	it("не уходит ниже последнего ряда", () => {
		expect(moveGridIndex(24, "down", 32, COLS)).toBe(24);
		expect(moveGridIndex(31, "down", 32, COLS)).toBe(31);
	});

	it("в неполном последнем ряду колонка прижимается к числу элементов", () => {
		// 20 элементов: 2 полных ряда (0–15) и последний ряд из 4 (16–19).
		expect(moveGridIndex(0, "down", 20, COLS)).toBe(8);
		expect(moveGridIndex(8, "down", 20, COLS)).toBe(16);
		expect(moveGridIndex(6, "down", 20, COLS)).toBe(14);
		// колонка 6 в последнем ряду не существует — прижимаемся к колонке 3.
		expect(moveGridIndex(14, "down", 20, COLS)).toBe(19);
		// с последнего ряда вниз не уходим.
		expect(moveGridIndex(19, "down", 20, COLS)).toBe(19);
	});

	it("индекс вне диапазона прижимается к границам", () => {
		expect(moveGridIndex(-5, "down", 32, COLS)).toBe(8);
		expect(moveGridIndex(99, "down", 32, COLS)).toBe(31);
		expect(moveGridIndex(-1, "left", 32, COLS)).toBe(0);
	});
});

describe("gridDirection", () => {
	it("сопоставляет стрелки с направлениями", () => {
		expect(gridDirection("ArrowUp")).toBe("up");
		expect(gridDirection("ArrowDown")).toBe("down");
		expect(gridDirection("ArrowLeft")).toBe("left");
		expect(gridDirection("ArrowRight")).toBe("right");
	});

	it("возвращает null для остальных клавиш", () => {
		expect(gridDirection("Enter")).toBeNull();
		expect(gridDirection("ArrowUpX")).toBeNull();
		expect(gridDirection("")).toBeNull();
	});
});
