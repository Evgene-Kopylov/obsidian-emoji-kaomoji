// Discord-style Custom Emojis
//
// :shortcode: renders as an image in Reading mode, Live Preview, and Source
// mode alike, but the note underneath still just contains plain ":shortcode:"
// text. It's a visual swap only.
//
// Images come from a vault folder (default "emojis/"), one file per
// shortcode: emojis/peepoHappy.png -> :peepoHappy:

const {
	Plugin,
	Notice,
	PluginSettingTab,
	Setting,
	TFile,
	normalizePath,
	EditorSuggest,
	prepareFuzzySearch,
	sortSearchResults,
	editorLivePreviewField,
} = require("obsidian");
const { ViewPlugin, Decoration, WidgetType, EditorView } = require("@codemirror/view");
const { RangeSetBuilder, StateEffect } = require("@codemirror/state");
const { syntaxTree } = require("@codemirror/language");

const DEFAULT_SETTINGS = {
	folderPath: "emojis",
	imageHeight: "28px",
	enableSuggester: true,
	// "always" | "livePreview" | "never" — Reading mode always renders
	// regardless of this setting.
	editingRenderMode: "always",
};

const IMAGE_EXTENSIONS = new Set(["png", "gif", "jpg", "jpeg", "webp", "svg", "avif"]);

// Only letters, digits, underscore, plus, and hyphen count as a valid name
const SHORTCODE_RE = /:([a-zA-Z0-9_+-]+):/g;

// Dispatched to every open editor when the emoji folder changes, so
// decorations rebuild even though the document itself didn't
const forceRefreshEffect = StateEffect.define();

module.exports = class CustomEmojiPlugin extends Plugin {
	async onload() {
		await this.loadSettings();

		// shortcode name -> { file, displayName }
		this.emojis = new Map();

		await this.ensureEmojiFolder();
		this.refreshEmojiRegistry();
		this.applyStyleVars();

		this._refreshTimer = null;
		this.registerEvent(this.app.vault.on("create", () => this.scheduleRefresh()));
		this.registerEvent(this.app.vault.on("delete", () => this.scheduleRefresh()));
		this.registerEvent(this.app.vault.on("rename", () => this.scheduleRefresh()));

		this.addCommand({
			id: "refresh-custom-emojis",
			name: "Refresh custom emojis",
			callback: () => {
				this.refreshEmojiRegistry();
				this.refreshOpenViews();
				new Notice(`Custom emojis refreshed (${this.emojis.size} found)`);
			},
		});

		this.registerMarkdownPostProcessor((el) => this.postProcessReadingView(el));
		this.registerEditorExtension(this.buildEditorExtension());
		this.registerEditorSuggest(new EmojiSuggest(this));
		this.addSettingTab(new CustomEmojiSettingTab(this.app, this));
	}

	onunload() {
		document.documentElement.style.removeProperty("--ces-emoji-height");
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.applyStyleVars();
		this.refreshOpenViews();
	}

	applyStyleVars() {
		document.documentElement.style.setProperty("--ces-emoji-height", this.settings.imageHeight);
	}

	async ensureEmojiFolder() {
		const path = normalizePath(this.settings.folderPath);
		if (!this.app.vault.getAbstractFileByPath(path)) {
			try {
				await this.app.vault.createFolder(path);
			} catch (e) {
				// Already exists, or we lost a race with another create. Either way, fine.
			}
		}
	}

	isUnderEmojiFolder(path) {
		const folder = normalizePath(this.settings.folderPath);
		return path === folder || path.startsWith(folder + "/");
	}

	scheduleRefresh() {
		// Debounce so a bulk sync/import doesn't trigger a rescan per file
		if (this._refreshTimer) clearTimeout(this._refreshTimer);
		this._refreshTimer = setTimeout(() => {
			this.refreshEmojiRegistry();
			this.refreshOpenViews();
		}, 200);
	}

	refreshEmojiRegistry() {
		const map = new Map();
		for (const file of this.app.vault.getFiles()) {
			if (!(file instanceof TFile)) continue;
			if (!this.isUnderEmojiFolder(file.path)) continue;
			if (!IMAGE_EXTENSIONS.has(file.extension.toLowerCase())) continue;
			map.set(file.basename, { file, displayName: file.basename });
		}
		this.emojis = map;
	}

	getEmoji(name) {
		return this.emojis.get(name);
	}

	createEmojiImg(emoji) {
		const img = document.createElement("img");
		img.className = "ces-emoji";
		img.src = this.app.vault.getResourcePath(emoji.file);
		img.alt = `:${emoji.displayName}:`;
		img.title = emoji.displayName;
		img.loading = "lazy";
		return img;
	}

	// Dispatches a no-op transaction to every open editor so decorations
	// rebuild right away, instead of waiting for the next doc/viewport change
	refreshOpenViews() {
		this.app.workspace.getLeavesOfType("markdown").forEach((leaf) => {
			const editor = leaf.view && leaf.view.editor;
			const cm = editor && editor.cm;
			if (cm) cm.dispatch({ effects: forceRefreshEffect.of(null) });
		});
	}

	postProcessReadingView(el) {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
			acceptNode: (node) => {
				let p = node.parentElement;
				while (p && p !== el) {
					if (p.tagName === "CODE" || p.tagName === "PRE") return NodeFilter.FILTER_REJECT;
					p = p.parentElement;
				}
				return NodeFilter.FILTER_ACCEPT;
			},
		});

		const nodes = [];
		let n;
		while ((n = walker.nextNode())) nodes.push(n);

		for (const node of nodes) {
			const text = node.nodeValue;
			if (!text || !text.includes(":")) continue;

			SHORTCODE_RE.lastIndex = 0;
			let match;
			let lastIndex = 0;
			let hasMatch = false;
			const frag = document.createDocumentFragment();

			while ((match = SHORTCODE_RE.exec(text))) {
				const emoji = this.getEmoji(match[1]);
				if (!emoji) continue;
				hasMatch = true;
				if (match.index > lastIndex) {
					frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
				}
				frag.appendChild(this.createEmojiImg(emoji));
				lastIndex = SHORTCODE_RE.lastIndex;
			}

			if (!hasMatch) continue;
			if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.slice(lastIndex)));
			node.parentNode.replaceChild(frag, node);
		}
	}

	buildEditorExtension() {
		const plugin = this;

		function isCodeContext(state, pos) {
			let node = syntaxTree(state).resolveInner(pos, 1);
			while (node) {
				const name = node.type.name.toLowerCase();
				if (name.includes("code") || name.includes("math")) return true;
				node = node.parent;
			}
			return false;
		}

		function buildDecorations(view) {
			const mode = plugin.settings.editingRenderMode;
			if (mode === "never") return Decoration.none;
			if (mode === "livePreview" && !view.state.field(editorLivePreviewField)) return Decoration.none;

			const builder = new RangeSetBuilder();

			for (const { from, to } of view.visibleRanges) {
				const text = view.state.doc.sliceString(from, to);
				SHORTCODE_RE.lastIndex = 0;
				let match;
				while ((match = SHORTCODE_RE.exec(text))) {
					const emoji = plugin.getEmoji(match[1]);
					if (!emoji) continue;

					const start = from + match.index;
					const end = start + match[0].length;

					if (isCodeContext(view.state, start)) continue;

					builder.add(start, end, Decoration.replace({ widget: new EmojiWidget(plugin, emoji) }));
				}
			}
			return builder.finish();
		}

		const emojiViewPlugin = ViewPlugin.fromClass(
			class {
				constructor(view) {
					this.decorations = buildDecorations(view);
				}
				update(update) {
					const forced = update.transactions.some((tr) =>
						tr.effects.some((e) => e.is(forceRefreshEffect))
					);
					const livePreviewToggled =
						update.startState.field(editorLivePreviewField) !== update.state.field(editorLivePreviewField);
					if (update.docChanged || update.viewportChanged || forced || livePreviewToggled) {
						this.decorations = buildDecorations(update.view);
					}
				}
			},
			{ decorations: (v) => v.decorations }
		);

		// Reuses the same ranges for cursor motion and deletion, so arrow
		// keys and backspace treat a rendered emoji as one unit instead of
		// stepping through its hidden ":name:" text character by character
		const atomicRanges = EditorView.atomicRanges.of((view) => view.plugin(emojiViewPlugin)?.decorations ?? Decoration.none);

		return [emojiViewPlugin, atomicRanges];
	}
};

class EmojiWidget extends WidgetType {
	constructor(plugin, emoji) {
		super();
		this.plugin = plugin;
		this.emoji = emoji;
	}
	eq(other) {
		return other.emoji.file.path === this.emoji.file.path && other.emoji.displayName === this.emoji.displayName;
	}
	toDOM() {
		return this.plugin.createEmojiImg(this.emoji);
	}
	// CodeMirror swallows clicks on widgets by default. Returning false lets
	// it place the cursor like it would for ordinary text instead.
	ignoreEvent() {
		return false;
	}
}

class EmojiSuggest extends EditorSuggest {
	constructor(plugin) {
		super(plugin.app);
		this.plugin = plugin;
	}

	onTrigger(cursor, editor) {
		if (!this.plugin.settings.enableSuggester) return null;

    const line = editor.getLine(cursor.line).slice(0, cursor.ch);

		const match = line.match(/:([a-zA-Z0-9_+-]+)$/);
		if (!match) return null;

		// Only trigger at a word boundary
		const colonIndex = match.index;
		if (colonIndex > 0 && /[a-zA-Z0-9_]/.test(line[colonIndex - 1])) return null;

		return {
			start: { line: cursor.line, ch: cursor.ch - match[0].length },
			end: cursor,
			query: match[1],
		};
	}

	getSuggestions(context) {
		// Obsidian's own fuzzy matcher
		const search = prepareFuzzySearch(context.query);
		const results = [];
		for (const value of this.plugin.emojis.values()) {
			const match = search(value.displayName);
			if (match) results.push({ value, match });
		}
		sortSearchResults(results);
		return results.slice(0, 30).map((r) => r.value);
	}

	renderSuggestion(emoji, el) {
		el.addClass("ces-emoji-suggestion");
		const img = this.plugin.createEmojiImg(emoji);
		img.addClass("ces-emoji-suggestion-thumb");
		el.appendChild(img);
		el.createSpan({ text: `:${emoji.displayName}:` });
	}

	selectSuggestion(emoji) {
		const { editor, start, end } = this.context;
		const inserted = `:${emoji.displayName}: `;
		editor.replaceRange(inserted, start, end);
		editor.setCursor({ line: start.line, ch: start.ch + inserted.length });
	}
}

class CustomEmojiSettingTab extends PluginSettingTab {
	constructor(app, plugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display() {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl("h2", { text: "Discord-style Custom Emojis" });

		new Setting(containerEl)
			.setName("Emoji folder")
			.setDesc("Vault folder containing your emoji images. Each filename (without extension) is the :shortcode: name.")
			.addText((text) =>
				text
					.setPlaceholder("emojis")
					.setValue(this.plugin.settings.folderPath)
					.onChange(async (value) => {
						this.plugin.settings.folderPath = value.trim() || DEFAULT_SETTINGS.folderPath;
						await this.plugin.ensureEmojiFolder();
						this.plugin.refreshEmojiRegistry();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Image height")
			.setDesc("CSS height for rendered emoji, e.g. 28px or 1.4em.")
			.addText((text) =>
				text
					.setPlaceholder("28px")
					.setValue(this.plugin.settings.imageHeight)
					.onChange(async (value) => {
						this.plugin.settings.imageHeight = value.trim() || DEFAULT_SETTINGS.imageHeight;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Show typeahead suggestions")
			.setDesc("Pop up a Discord-style suggestion list while typing a shortcode.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.enableSuggester).onChange(async (value) => {
					this.plugin.settings.enableSuggester = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Render while editing")
			.setDesc("Reading mode always renders regardless of this setting.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("always", "Always")
					.addOption("livePreview", "Live Preview only")
					.addOption("never", "Never")
					.setValue(this.plugin.settings.editingRenderMode)
					.onChange(async (value) => {
						this.plugin.settings.editingRenderMode = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Refresh now")
			.setDesc(`Currently loaded: ${this.plugin.emojis.size} emoji(s).`)
			.addButton((btn) =>
				btn.setButtonText("Refresh").onClick(() => {
					this.plugin.refreshEmojiRegistry();
					this.plugin.refreshOpenViews();
					new Notice(`Custom emojis refreshed (${this.plugin.emojis.size} found)`);
					this.display();
				})
			);
	}
}
