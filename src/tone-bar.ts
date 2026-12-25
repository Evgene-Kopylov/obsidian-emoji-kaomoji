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
	update(entry: EmojiEntry | undefined, tone: number): void;
}

/** Узкие плитки выбора тона кожи: без тона и пять оттенков. */
export function createToneBar(onSelect: (tone: number) => void): ToneBar {
	const el = document.createElement("div");
	el.className = "ces-tone-bar";

	const buttons: HTMLButtonElement[] = [];
	for (let tone = 0; tone <= SKIN_TONE_COUNT; tone++) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "ces-tone-swatch";
		button.style.backgroundColor = SKIN_TONE_COLORS[tone];
		button.title = SKIN_TONE_LABELS[tone];
		button.setAttribute("aria-label", SKIN_TONE_LABELS[tone]);
		button.dataset.tone = String(tone);
		// Не уводим фокус из редактора: иначе popup подсказок закроется.
		button.addEventListener("mousedown", (event) => event.preventDefault());
		button.addEventListener("click", (event) => {
			event.preventDefault();
			event.stopPropagation();
			onSelect(tone);
		});
		buttons.push(button);
		el.appendChild(button);
	}

	return {
		el,
		update(entry, tone) {
			el.classList.toggle("is-hidden", !entry || !hasSkinTones(entry));
			buttons.forEach((button, index) => {
				const active = index === tone;
				button.classList.toggle("is-active", active);
				button.setAttribute("aria-pressed", String(active));
			});
		},
	};
}
