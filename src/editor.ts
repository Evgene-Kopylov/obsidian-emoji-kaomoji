import { editorLivePreviewField } from "obsidian";
import { syntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import {
	RangeSetBuilder,
	StateEffect,
	type EditorState,
	type Extension,
} from "@codemirror/state";
import {
	Decoration,
	EditorView,
	ViewPlugin,
	WidgetType,
	type DecorationSet,
	type ViewUpdate,
} from "@codemirror/view";
import { SHORTCODE_RE } from "./constants";
import { isRangeActive } from "./editor-selection";
import { shouldRenderInEditor } from "./render-mode";
import type { CustomEmojiEntry, EmojiHost } from "./types";

// Отправляется во все открытые редакторы при изменении реестра,
// чтобы декорации пересобрались, хотя документ не менялся.
export const forceRefreshEffect = StateEffect.define<null>();

function isCodeContext(state: EditorState, pos: number): boolean {
	let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1);
	while (node) {
		const name = node.type.name.toLowerCase();
		if (name.includes("code") || name.includes("math")) return true;
		node = node.parent;
	}
	return false;
}

class EmojiWidget extends WidgetType {
	constructor(
		private readonly host: EmojiHost,
		private readonly emoji: CustomEmojiEntry,
	) {
		super();
	}

	override eq(other: WidgetType): boolean {
		return (
			other instanceof EmojiWidget &&
			other.emoji.path === this.emoji.path &&
			other.emoji.displayName === this.emoji.displayName
		);
	}

	override toDOM(): HTMLElement {
		return this.host.createEmojiImg(this.emoji);
	}

	// CodeMirror по умолчанию съедает клики по виджетам. false возвращает
	// обычное поведение — курсор ставится как по тексту.
	override ignoreEvent(): boolean {
		return false;
	}
}

export function buildEditorExtension(host: EmojiHost): Extension {
	function buildDecorations(view: EditorView): DecorationSet {
		if (!shouldRenderInEditor(host.settings.editingRenderMode, view.state.field(editorLivePreviewField))) {
			return Decoration.none;
		}

		const builder = new RangeSetBuilder<Decoration>();

		for (const { from, to } of view.visibleRanges) {
			const text = view.state.doc.sliceString(from, to);
			SHORTCODE_RE.lastIndex = 0;
			let match: RegExpExecArray | null;
			while ((match = SHORTCODE_RE.exec(text))) {
				const emoji = host.getEmoji(match[1]);
				if (!emoji) continue;

				const start = from + match.index;
				const end = start + match[0].length;
				if (isCodeContext(view.state, start)) continue;
				// Курсор на эмодзи или выделение пересекает его — показываем текст.
				if (isRangeActive(view.state.selection.ranges, start, end)) continue;

				builder.add(start, end, Decoration.replace({ widget: new EmojiWidget(host, emoji) }));
			}
		}
		return builder.finish();
	}

	const emojiViewPlugin = ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = buildDecorations(view);
			}

			update(update: ViewUpdate): void {
				const forced = update.transactions.some((tr) =>
					tr.effects.some((effect) => effect.is(forceRefreshEffect)),
				);
				const livePreviewToggled =
					update.startState.field(editorLivePreviewField) !==
					update.state.field(editorLivePreviewField);
				if (update.docChanged || update.viewportChanged || forced || livePreviewToggled || update.selectionSet) {
					this.decorations = buildDecorations(update.view);
				}
			}
		},
		{ decorations: (view) => view.decorations },
	);

	// Те же диапазоны используются для перемещения курсора и удаления:
	// стрелки и backspace воспринимают эмодзи как единое целое.
	const atomicRanges = EditorView.atomicRanges.of(
		(view) => view.plugin(emojiViewPlugin)?.decorations ?? Decoration.none,
	);

	return [emojiViewPlugin, atomicRanges];
}
