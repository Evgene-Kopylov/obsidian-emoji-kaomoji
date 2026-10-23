/** Направление перемещения по сетке эмодзи. */
export type GridDirection = "up" | "down" | "left" | "right";

/**
 * Клавиша стрелки -> направление по сетке.
 * Возвращает `null` для клавиш, не относящихся к навигации.
 */
export function gridDirection(key: string): GridDirection | null {
	switch (key) {
		case "ArrowUp":
			return "up";
		case "ArrowDown":
			return "down";
		case "ArrowLeft":
			return "left";
		case "ArrowRight":
			return "right";
		default:
			return null;
	}
}

/**
 * Новый линейный индекс после перемещения по сетке.
 *
 * Сетка раскладывается по строкам: позиция `i` — это строка `floor(i / columns)`
 * и колонка `i % columns`. Перемещение считается явно из этих координат,
 * без опоры на порядок элементов в DOM Obsidian.
 *
 * Границы не «перетекают»: с последнего ряда вниз или с края ряда вбок
 * индекс остаётся на месте. В неполном последнем ряду колонка прижимается
 * к фактическому числу элементов ряда.
 */
export function moveGridIndex(
	current: number,
	direction: GridDirection,
	total: number,
	columns: number,
): number {
	if (total <= 0) return 0;

	const index = Math.min(Math.max(current, 0), total - 1);
	const col = index % columns;
	const row = Math.floor(index / columns);
	const rows = Math.ceil(total / columns);
	const lastRowCount = total - (rows - 1) * columns;

	switch (direction) {
		case "up":
			return row === 0 ? index : (row - 1) * columns + col;

		case "down": {
			if (row >= rows - 1) return index;
			const nextCol = row + 1 === rows - 1 ? Math.min(col, lastRowCount - 1) : col;
			return (row + 1) * columns + nextCol;
		}

		case "left":
			return col === 0 ? index : index - 1;

		case "right": {
			if (col === columns - 1 || index + 1 >= total) return index;
			return index + 1;
		}
	}
}
