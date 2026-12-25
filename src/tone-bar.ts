import {
	SKIN_TONE_COLORS,
	SKIN_TONE_COUNT,
	SKIN_TONE_LABELS,
	hasSkinTones,
} from "./skin-tone";
import type { EmojiEntry } from "./types";

export interface ToneBar {
	el: HTMLElement;
	/** Показывает плитки только для эмодзи с поддержкой тона кожи. */
	update(entry: EmojiEntry | undefined): void;
}

/** Узкие плитки тонов кожи: клик вставляет эмодзи с этим тоном. */
export function createToneBar(onSelect: (tone: number) => void): ToneBar {
	const el = document.createElement("div");
	el.className = "ces-tone-bar";

	for (let tone = 1; tone <= SKIN_TONE_COUNT; tone++) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "ces-tone-swatch";
		button.style.backgroundColor = SKIN_TONE_COLORS[tone - 1];
		button.title = SKIN_TONE_LABELS[tone - 1];
		button.setAttribute("aria-label", SKIN_TONE_LABELS[tone - 1]);
		button.dataset.tone = String(tone);
		// Не уводим фокус из редактора: иначе popup подсказок закроется.
		button.addEventListener("mousedown", (event) => event.preventDefault());
		button.addEventListener("click", (event) => {
			event.preventDefault();
			event.stopPropagation();
			onSelect(tone);
		});
		el.appendChild(button);
	}

	return {
		el,
		update(entry) {
			el.classList.toggle("is-hidden", !entry || !hasSkinTones(entry));
		},
	};
}
