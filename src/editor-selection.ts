/** Минимальная форма выделения/курсора для проверки «активен ли диапазон». */
export interface TextRange {
	empty: boolean;
	from: number;
	to: number;
	head: number;
}

/**
 * Находится ли курсор или выделение на диапазоне `[from, to]`.
 *
 * Курсор (пустое выделение) на границе или внутри диапазона — «на эмодзи»;
 * непустое выделение, пересекающее диапазон, — тоже. В этих случаях в
 * Live Preview показываем текст `:shortcode:` вместо картинки.
 */
export function isRangeActive(ranges: readonly TextRange[], from: number, to: number): boolean {
	for (const range of ranges) {
		if (range.empty) {
			if (range.head >= from && range.head <= to) return true;
		} else if (range.from < to && range.to > from) {
			return true;
		}
	}
	return false;
}
