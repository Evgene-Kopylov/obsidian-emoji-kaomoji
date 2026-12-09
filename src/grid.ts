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
 * Ширина каомодзи в колонках: короткие занимают одну ячейку, длинные —
 * столько, сколько нужно по длине, но не больше `maxSpan`.
 */
export function kaomojiGridSpan(
	char: string,
	maxSpan: number,
	charsPerSpan: number,
): number {
	return Math.min(maxSpan, Math.max(1, Math.ceil(char.length / charsPerSpan)));
}

/** Положение записи в сетке: ряд, начальная колонка и ширина в колонках. */
export interface GridPlacement {
	row: number;
	col: number;
	span: number;
}

/**
 * Раскладка записей разной ширины по строкам — так же, как это делает CSS Grid
 * с `grid-auto-flow: row` без `dense`: запись переносится целиком, если не
 * помещается в остаток ряда.
 */
export function layoutGrid(spans: number[], columns: number): GridPlacement[] {
	const width = Math.max(1, Math.floor(columns));
	const placements: GridPlacement[] = [];
	let row = 0;
	let col = 0;

	for (const rawSpan of spans) {
		const span = Math.min(Math.max(Math.floor(rawSpan), 1), width);
		if (col + span > width) {
			row += 1;
			col = 0;
		}

		placements.push({ row, col, span });
		col += span;

		if (col >= width) {
			row += 1;
			col = 0;
		}
	}

	return placements;
}

/**
 * Перемещение по сетке с записями разной ширины (каомодзи шире эмодзи).
 * Вбок — только на соседа в том же ряду, вверх/вниз — на запись в соседнем
 * ряду с ближайшим центром. Так подсветка и вставка не расходятся.
 */
export function moveGridIndexBySpans(
	current: number,
	direction: GridDirection,
	spans: number[],
	columns: number,
): number {
	const total = spans.length;
	if (total <= 0) return 0;

	const index = Math.min(Math.max(current, 0), total - 1);
	const placements = layoutGrid(spans, columns);
	const item = placements[index];

	switch (direction) {
		case "left": {
			if (index === 0) return index;
			const previous = placements[index - 1];
			return previous.row === item.row && previous.col + previous.span === item.col
				? index - 1
				: index;
		}

		case "right": {
			if (index + 1 >= total) return index;
			const next = placements[index + 1];
			return next.row === item.row && next.col === item.col + item.span ? index + 1 : index;
		}

		case "up":
		case "down": {
			const targetRow = item.row + (direction === "up" ? -1 : 1);
			const center = item.col + item.span / 2;
			let best = index;
			let bestDistance = Infinity;

			placements.forEach((placement, position) => {
				if (placement.row !== targetRow) return;
				const distance = Math.abs(placement.col + placement.span / 2 - center);
				if (distance < bestDistance) {
					best = position;
					bestDistance = distance;
				}
			});

			return best;
		}
	}
}
