import type { EditingRenderMode } from "./types";

/**
 * Показывать ли эмодзи в редакторе.
 *
 * В source mode текст `:shortcode:` должен быть виден всегда — это режим
 * сырого markdown, картинки там не рисуем. Поэтому `livePreview` рендерит
 * только в Live Preview, а `always` форсирует рендер в любом режиме.
 */
export function shouldRenderInEditor(mode: EditingRenderMode, isLivePreview: boolean): boolean {
	if (mode === "never") return false;
	if (mode === "livePreview") return isLivePreview;
	return true;
}
