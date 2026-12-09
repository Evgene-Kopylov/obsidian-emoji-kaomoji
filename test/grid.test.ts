import { describe, expect, it } from "vitest";
import {
	gridDirection,
	kaomojiGridSpan,
	layoutGrid,
	moveGridIndex,
	moveGridIndexBySpans,
} from "../src/grid";

const COLS = 8;

const uniform = (total: number) => Array(total).fill(1);

describe("moveGridIndexBySpans: одинаковая ширина (сетка 8 в ряд)", () => {
	it("вниз уходит на целый ряд, а не на соседа справа", () => {
		// Это и есть баг: «вниз» раньше вставлял соседа справа (индекс 1).
		expect(moveGridIndexBySpans(0, "down", uniform(32), COLS)).toBe(8);
	});

	it("вправо/влево двигают на одного соседа в ряду", () => {
		expect(moveGridIndexBySpans(0, "right", uniform(32), COLS)).toBe(1);
		expect(moveGridIndexBySpans(1, "left", uniform(32), COLS)).toBe(0);
	});

	it("вверх возвращает на ряд выше, в той же колонке", () => {
		expect(moveGridIndexBySpans(8, "up", uniform(32), COLS)).toBe(0);
		expect(moveGridIndexBySpans(10, "up", uniform(32), COLS)).toBe(2);
	});

	it("не выходит за верхний и левый край", () => {
		expect(moveGridIndexBySpans(0, "up", uniform(32), COLS)).toBe(0);
		expect(moveGridIndexBySpans(0, "left", uniform(32), COLS)).toBe(0);
		expect(moveGridIndexBySpans(8, "left", uniform(32), COLS)).toBe(8); // колонка 0, нет переноса на прошлый ряд
	});

	it("не переносит вправо с конца ряда на следующий ряд", () => {
		expect(moveGridIndexBySpans(7, "right", uniform(32), COLS)).toBe(7);
		expect(moveGridIndexBySpans(15, "right", uniform(32), COLS)).toBe(15);
	});

	it("не уходит ниже последнего ряда", () => {
		expect(moveGridIndexBySpans(24, "down", uniform(32), COLS)).toBe(24);
		expect(moveGridIndexBySpans(31, "down", uniform(32), COLS)).toBe(31);
	});

	it("в неполном последнем ряду колонка прижимается к числу элементов", () => {
		// 20 элементов: 2 полных ряда (0–15) и последний ряд из 4 (16–19).
		expect(moveGridIndexBySpans(0, "down", uniform(20), COLS)).toBe(8);
		expect(moveGridIndexBySpans(8, "down", uniform(20), COLS)).toBe(16);
		expect(moveGridIndexBySpans(6, "down", uniform(20), COLS)).toBe(14);
		// колонка 6 в последнем ряду не существует — прижимаемся к колонке 3.
		expect(moveGridIndexBySpans(14, "down", uniform(20), COLS)).toBe(19);
		// с последнего ряда вниз не уходим.
		expect(moveGridIndexBySpans(19, "down", uniform(20), COLS)).toBe(19);
	});

	it("индекс вне диапазона прижимается к границам", () => {
		expect(moveGridIndexBySpans(-5, "down", uniform(32), COLS)).toBe(8);
		expect(moveGridIndexBySpans(99, "down", uniform(32), COLS)).toBe(31);
		expect(moveGridIndexBySpans(-1, "left", uniform(32), COLS)).toBe(0);
	});
});

describe("layoutGrid: записи разной ширины", () => {
	it("укладывает одинаковые записи по 8 в ряд", () => {
		const placements = layoutGrid(Array(10).fill(1), COLS);
		expect(placements[0]).toEqual({ row: 0, col: 0, span: 1 });
		expect(placements[7]).toEqual({ row: 0, col: 7, span: 1 });
		expect(placements[8]).toEqual({ row: 1, col: 0, span: 1 });
	});

	it("переносит широкую запись целиком, если она не влезает в остаток ряда", () => {
		const spans = [1, 1, 1, 1, 1, 1, 4];
		const placements = layoutGrid(spans, COLS);

		expect(placements[5]).toEqual({ row: 0, col: 5, span: 1 });
		expect(placements[6]).toEqual({ row: 1, col: 0, span: 4 });
	});

	it("ставит две каомодзи по половине ряда", () => {
		const placements = layoutGrid([4, 4, 4], COLS);
		expect(placements[0]).toEqual({ row: 0, col: 0, span: 4 });
		expect(placements[1]).toEqual({ row: 0, col: 4, span: 4 });
		expect(placements[2]).toEqual({ row: 1, col: 0, span: 4 });
	});
});

describe("moveGridIndexBySpans", () => {
	it("вниз ведёт в соседний ряд с ближайшим центром, а не на +8", () => {
		// Ряд 0 — восемь эмодзи, ряд 1 — две каомодзи по полряда.
		const spans = [...Array(8).fill(1), 4, 4];
		expect(moveGridIndexBySpans(0, "down", spans, COLS)).toBe(8);
		expect(moveGridIndexBySpans(3, "down", spans, COLS)).toBe(8);
		expect(moveGridIndexBySpans(4, "down", spans, COLS)).toBe(9);
		expect(moveGridIndexBySpans(9, "up", spans, COLS)).toBe(5);
	});

	it("вбок — только на соседа в том же ряду", () => {
		const spans = [...Array(8).fill(1), 4, 4];
		expect(moveGridIndexBySpans(0, "right", spans, COLS)).toBe(1);
		expect(moveGridIndexBySpans(7, "right", spans, COLS)).toBe(7);
		expect(moveGridIndexBySpans(8, "right", spans, COLS)).toBe(9);
		expect(moveGridIndexBySpans(9, "left", spans, COLS)).toBe(8);
		expect(moveGridIndexBySpans(8, "left", spans, COLS)).toBe(8);
	});

	it("с каомодзи в каждом ряду вниз ведёт на второй элемент", () => {
		const spans = [4, 4, 4, 4, 4, 4];
		expect(moveGridIndexBySpans(0, "down", spans, COLS)).toBe(2);
		expect(moveGridIndexBySpans(1, "down", spans, COLS)).toBe(3);
		expect(moveGridIndexBySpans(2, "up", spans, COLS)).toBe(0);
	});

	it("не выходит за границы пустого и неполного списка", () => {
		expect(moveGridIndexBySpans(0, "down", [], COLS)).toBe(0);
		expect(moveGridIndexBySpans(0, "down", [1], COLS)).toBe(0);
		expect(moveGridIndexBySpans(99, "down", [1, 1], COLS)).toBe(1);
	});
});

describe("kaomojiGridSpan", () => {
	it("короткий каомодзи занимает одну колонку", () => {
		expect(kaomojiGridSpan("(^_^)", 4, 5)).toBe(1);
		expect(kaomojiGridSpan("(＾▽＾)", 3, 6)).toBe(1);
	});

	it("длинный занимает больше колонок, но не больше максимума", () => {
		expect(kaomojiGridSpan("(╯°□°）╯︵ ┻━┻", 4, 5)).toBe(3);
		expect(kaomojiGridSpan("x".repeat(30), 4, 5)).toBe(4);
		expect(kaomojiGridSpan("x".repeat(30), 3, 6)).toBe(3);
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
