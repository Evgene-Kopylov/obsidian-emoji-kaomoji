import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../src/constants";
import { shouldRenderInEditor } from "../src/render-mode";

describe("shouldRenderInEditor", () => {
	it("livePreview рендерит только в Live Preview", () => {
		expect(shouldRenderInEditor("livePreview", true)).toBe(true);
		expect(shouldRenderInEditor("livePreview", false)).toBe(false);
	});

	it("never не рендерит в редакторе", () => {
		expect(shouldRenderInEditor("never", true)).toBe(false);
		expect(shouldRenderInEditor("never", false)).toBe(false);
	});

	it("always рендерит в любом режиме", () => {
		expect(shouldRenderInEditor("always", true)).toBe(true);
		expect(shouldRenderInEditor("always", false)).toBe(true);
	});

	it("по умолчанию source mode показывает текст", () => {
		expect(shouldRenderInEditor(DEFAULT_SETTINGS.editingRenderMode, false)).toBe(false);
		expect(shouldRenderInEditor(DEFAULT_SETTINGS.editingRenderMode, true)).toBe(true);
	});
});
