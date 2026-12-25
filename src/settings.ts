import { Notice, PluginSettingTab, Setting, type App } from "obsidian";
import { DEFAULT_SETTINGS, KAOMOJI_MAX_LENGTH } from "./constants";
import kaomojiData from "./data/kaomoji.json";
import type CustomEmojiPlugin from "./main";
import { SKIN_TONE_OPTIONS, normalizeSkinTone } from "./skin-tone";
import type { AnimationMode, EditingRenderMode } from "./types";

interface KaomojiFile {
	collections: Array<{
		title: string;
		symbols: Array<{ char: string; name: string; aliases: string[] }>;
	}>;
}

export class CustomEmojiSettingTab extends PluginSettingTab {
	private readonly plugin: CustomEmojiPlugin;
	private draftKaomojiChar = "";
	private draftKaomojiAliases = "";
	private builtInKaomojiOpen = true;
	private readonly openDisabledGroups = new Set<string>();

	constructor(app: App, plugin: CustomEmojiPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private async refreshKaomoji(rerender = true): Promise<void> {
		await this.plugin.refreshEmojiRegistry();
		await this.plugin.saveSettings();
		if (rerender) this.display();
	}

	private async setKaomojiEnabled(char: string, enabled: boolean): Promise<void> {
		const disabled = new Set(this.plugin.settings.disabledKaomoji);
		if (enabled) disabled.delete(char);
		else disabled.add(char);
		this.plugin.settings.disabledKaomoji = [...disabled];
		await this.refreshKaomoji(false);
	}

	private async addKaomoji(): Promise<void> {
		const char = this.draftKaomojiChar.trim();
		const aliases = this.draftKaomojiAliases
			.split(",")
			.map((alias) => alias.trim())
			.filter((alias) => alias.length > 0);

		if (!char) {
			new Notice("Enter kaomoji text");
			return;
		}
		if (char.length > KAOMOJI_MAX_LENGTH) {
			new Notice(`Kaomoji is longer than ${KAOMOJI_MAX_LENGTH} characters`);
			return;
		}
		if (aliases.length === 0) {
			new Notice("Add at least one alias");
			return;
		}
		const uniqueAliases = new Set(aliases.map((alias) => alias.toLowerCase()));
		if (uniqueAliases.size !== aliases.length) {
			new Notice("Aliases must be unique");
			return;
		}
		if (this.plugin.settings.customKaomoji.some((item) => item.char === char)) {
			new Notice("This kaomoji is already added");
			return;
		}

		this.plugin.settings.customKaomoji = [
			...this.plugin.settings.customKaomoji,
			{ char, aliases },
		];
		this.draftKaomojiChar = "";
		this.draftKaomojiAliases = "";
		await this.refreshKaomoji();
	}

	override display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl("h2", { text: "Emoji Kaomoji Text Symbols" });

		new Setting(containerEl)
			.setName("Emoji folder")
			.setDesc(
				"Vault folder containing your emoji images. Each collection is a subfolder with an index.json; the filename without extension is the :shortcode: name.",
			)
			.addText((text) =>
				text
					.setPlaceholder("emojis")
					.setValue(this.plugin.settings.folderPath)
					.onChange(async (value) => {
						this.plugin.settings.folderPath = value.trim() || DEFAULT_SETTINGS.folderPath;
						await this.plugin.ensureEmojiFolder();
						await this.plugin.refreshEmojiRegistry();
						await this.plugin.saveSettings();
					}),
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
					}),
			);

		new Setting(containerEl)
			.setName("Emoji animation")
			.setDesc("By default emoji are static. Hover plays the animation only while the pointer is over it.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("never", "Never")
					.addOption("hover", "On hover")
					.addOption("always", "Always")
					.setValue(this.plugin.settings.animation)
					.onChange(async (value) => {
						this.plugin.settings.animation = value as AnimationMode;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Default skin tone")
			.setDesc(
				"Skin tone for standard emojis by default. Clicking a tone tile in the picker inserts that tone once.",
			)
			.addDropdown((dropdown) => {
				for (const option of SKIN_TONE_OPTIONS) {
					dropdown.addOption(String(option.value), option.label);
				}
				dropdown
					.setValue(String(this.plugin.settings.defaultSkinTone))
					.onChange(async (value) => {
						this.plugin.settings.defaultSkinTone = normalizeSkinTone(Number(value));
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName("Show typeahead suggestions")
			.setDesc("Pop up a suggestion list while typing a shortcode.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.enableSuggester).onChange(async (value) => {
					this.plugin.settings.enableSuggester = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Show kaomoji")
			.setDesc("Built-in and custom kaomoji in search and the picker.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.enableKaomoji).onChange(async (value) => {
					this.plugin.settings.enableKaomoji = value;
					await this.refreshKaomoji();
				}),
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
						this.plugin.settings.editingRenderMode = value as EditingRenderMode;
						await this.plugin.saveSettings();
					}),
			);

		containerEl.createEl("h3", { text: "Custom kaomoji" });

		new Setting(containerEl)
			.setName("Add kaomoji")
			.setDesc(`Kaomoji text and comma-separated aliases. Max ${KAOMOJI_MAX_LENGTH} characters.`)
			.addText((text) =>
				text
					.setPlaceholder("(＾▽＾)")
					.setValue(this.draftKaomojiChar)
					.onChange((value) => {
						this.draftKaomojiChar = value;
					}),
			)
			.addText((text) =>
				text
					.setPlaceholder("радость, happy")
					.setValue(this.draftKaomojiAliases)
					.onChange((value) => {
						this.draftKaomojiAliases = value;
					}),
			)
			.addButton((button) =>
				button.setButtonText("Add").setCta().onClick(() => void this.addKaomoji()),
			);

		if (this.plugin.settings.customKaomoji.length === 0) {
			containerEl.createEl("p", { text: "No custom kaomoji yet." });
		} else {
			this.plugin.settings.customKaomoji.forEach((item, index) => {
				new Setting(containerEl)
					.setName(item.char)
					.setDesc(item.aliases.join(", "))
					.addButton((button) =>
						button
							.setButtonText("Delete")
							.setWarning()
							.onClick(async () => {
								this.plugin.settings.customKaomoji =
									this.plugin.settings.customKaomoji.filter(
										(_, position) => position !== index,
									);
								await this.refreshKaomoji();
							}),
					);
			});
		}

		const builtIn = (kaomojiData as KaomojiFile).collections;
		const total = builtIn.reduce((sum, collection) => sum + collection.symbols.length, 0);
		const disabled = new Set(this.plugin.settings.disabledKaomoji);

		const details = containerEl.createEl("details");
		details.open = this.builtInKaomojiOpen;
		details.addEventListener("toggle", () => {
			this.builtInKaomojiOpen = details.open;
		});
		const summaryEl = details.createEl("summary");

		const filterEl = details.createEl("input", {
			cls: "ces-kaomoji-filter",
			attr: { type: "search", placeholder: "Filter kaomoji…" },
		});

		let applyVisibility = (): void => {};

		const groups: Array<{
			title: string;
			heading: HTMLElement;
			enabled: HTMLElement;
			disabledDetails: HTMLDetailsElement;
			disabledSummary: HTMLElement;
			rows: Array<{ el: HTMLElement; char: string; text: string }>;
		}> = [];

		for (const collection of builtIn) {
			const heading = details.createEl("h4", { text: collection.title });
			const enabledContainer = details.createDiv({ cls: "ces-kaomoji-group" });
			const disabledDetails = details.createEl("details", {
				cls: "ces-kaomoji-disabled",
			});
			disabledDetails.open = this.openDisabledGroups.has(collection.title);
			const disabledSummary = disabledDetails.createEl("summary");
			const disabledContainer = disabledDetails.createDiv({ cls: "ces-kaomoji-group" });

			disabledSummary.addEventListener("click", () => {
				queueMicrotask(() => {
					if (disabledDetails.open) this.openDisabledGroups.add(collection.title);
					else this.openDisabledGroups.delete(collection.title);
				});
			});

			const rows: Array<{ el: HTMLElement; char: string; text: string }> = [];

			for (const symbol of collection.symbols) {
				const container = disabled.has(symbol.char) ? disabledContainer : enabledContainer;
				let rowEl: HTMLElement | null = null;

				const setting = new Setting(container)
					.setName(symbol.char)
					.setDesc(symbol.aliases.join(", "))
					.addToggle((toggle) =>
						toggle.setValue(!disabled.has(symbol.char)).onChange(async (value) => {
							await this.setKaomojiEnabled(symbol.char, value);
							if (rowEl) {
								(value ? enabledContainer : disabledContainer).appendChild(rowEl);
							}
							applyVisibility();
						}),
					);

				rowEl = setting.settingEl;
				rows.push({
					el: rowEl,
					char: symbol.char,
					text: `${symbol.char} ${symbol.name} ${symbol.aliases.join(" ")} ${collection.title}`.toLowerCase(),
				});
			}

			groups.push({
				title: collection.title,
				heading,
				enabled: enabledContainer,
				disabledDetails,
				disabledSummary,
				rows,
			});
		}

		applyVisibility = (): void => {
			const disabledNow = new Set(this.plugin.settings.disabledKaomoji);
			const query = filterEl.value.trim().toLowerCase();
			let disabledCount = 0;

			for (const group of groups) {
				let enabledVisible = false;
				let disabledVisible = false;
				let groupDisabledCount = 0;

				for (const row of group.rows) {
					const isDisabled = disabledNow.has(row.char);
					if (isDisabled) groupDisabledCount += 1;
					const matches = !query || row.text.includes(query);
					row.el.style.display = matches ? "" : "none";
					if (matches) {
						if (isDisabled) disabledVisible = true;
						else enabledVisible = true;
					}
				}

				disabledCount += groupDisabledCount;
				group.disabledSummary.setText(`Disabled (${groupDisabledCount})`);
				group.disabledDetails.style.display = groupDisabledCount === 0 ? "none" : "";

				if (query) {
					group.heading.style.display = enabledVisible || disabledVisible ? "" : "none";
					group.enabled.style.display = enabledVisible ? "" : "none";
					group.disabledDetails.style.display = disabledVisible ? "" : "none";
					group.disabledDetails.open = disabledVisible;
				} else {
					group.heading.style.display = "";
					group.enabled.style.display = "";
					group.disabledDetails.open = this.openDisabledGroups.has(group.title);
				}
			}

			summaryEl.setText(`Built-in kaomoji (${total - disabledCount} of ${total})`);
		};

		filterEl.addEventListener("input", applyVisibility);
		applyVisibility();

		new Setting(containerEl)
			.setName("Refresh now")
			.setDesc(
				`Сейчас загружено: ${this.plugin.registry.entries.length} эмодзи (${this.plugin.registry.customByShortcode.size} кастомных).`,
			)
			.addButton((button) =>
				button.setButtonText("Refresh").onClick(async () => {
					await this.plugin.refreshEmojiRegistry();
					this.plugin.refreshOpenViews();
					new Notice(
						`Custom emojis refreshed (${this.plugin.registry.customByShortcode.size} found)`,
					);
					this.display();
				}),
			);
	}
}
