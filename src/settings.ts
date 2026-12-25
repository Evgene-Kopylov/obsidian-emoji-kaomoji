import {
	Notice,
	PluginSettingTab,
	Setting,
	type App,
	type ButtonComponent,
	type SettingDefinition,
	type SettingDefinitionItem,
} from "obsidian";
import { DEFAULT_SETTINGS, KAOMOJI_MAX_LENGTH } from "./constants";
import kaomojiData from "./data/kaomoji.json";
import type CustomEmojiPlugin from "./main";
import { SKIN_TONE_OPTIONS, normalizeSkinTone } from "./skin-tone";
import type { AnimationMode, EditingRenderMode } from "./types";

const KAOMOJI_TOGGLE_KEY_PREFIX = "kaomoji:";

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

	private rerenderSettings(): void {
		// update() появился в Obsidian 1.13; на старых версиях перерисовываем вручную.
		const update = (this as unknown as Record<string, unknown>)["update"];
		if (typeof update === "function") update.call(this);
		else this.renderImperative();
	}

	private setDestructive(button: ButtonComponent): void {
		// setDestructive() появился в Obsidian 1.13; на старых версиях остаётся обычная кнопка.
		const setDestructive = (button as unknown as Record<string, unknown>)["setDestructive"];
		if (typeof setDestructive === "function") setDestructive.call(button);
	}

	private async refreshKaomoji(rerender = true): Promise<void> {
		await this.plugin.refreshEmojiRegistry();
		await this.plugin.saveSettings();
		if (rerender) this.rerenderSettings();
	}

	private async setKaomojiEnabled(char: string, enabled: boolean): Promise<void> {
		const disabled = new Set(this.plugin.settings.disabledKaomoji);
		if (enabled) disabled.delete(char);
		else disabled.add(char);
		this.plugin.settings.disabledKaomoji = [...disabled];
		await this.refreshKaomoji(false);
	}

	private async deleteCustomKaomoji(index: number): Promise<void> {
		this.plugin.settings.customKaomoji = this.plugin.settings.customKaomoji.filter(
			(_, position) => position !== index,
		);
		await this.refreshKaomoji();
	}

	private async refreshNow(): Promise<void> {
		await this.plugin.refreshEmojiRegistry();
		this.plugin.refreshOpenViews();
		new Notice(`Custom emojis refreshed (${this.plugin.registry.customByShortcode.size} found)`);
		this.rerenderSettings();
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

	override getControlValue(key: string): unknown {
		if (key.startsWith(KAOMOJI_TOGGLE_KEY_PREFIX)) {
			const char = key.slice(KAOMOJI_TOGGLE_KEY_PREFIX.length);
			return !this.plugin.settings.disabledKaomoji.includes(char);
		}
		switch (key) {
			case "folderPath":
				return this.plugin.settings.folderPath;
			case "imageHeight":
				return this.plugin.settings.imageHeight;
			case "animation":
				return this.plugin.settings.animation;
			case "defaultSkinTone":
				return String(this.plugin.settings.defaultSkinTone);
			case "enableSuggester":
				return this.plugin.settings.enableSuggester;
			case "enableKaomoji":
				return this.plugin.settings.enableKaomoji;
			case "editingRenderMode":
				return this.plugin.settings.editingRenderMode;
			default:
				return undefined;
		}
	}

	override async setControlValue(key: string, value: unknown): Promise<void> {
		if (key.startsWith(KAOMOJI_TOGGLE_KEY_PREFIX)) {
			const char = key.slice(KAOMOJI_TOGGLE_KEY_PREFIX.length);
			await this.setKaomojiEnabled(char, Boolean(value));
			return;
		}
		switch (key) {
			case "folderPath":
				this.plugin.settings.folderPath =
					typeof value === "string" && value.trim()
						? value.trim()
						: DEFAULT_SETTINGS.folderPath;
				await this.plugin.ensureEmojiFolder();
				await this.plugin.refreshEmojiRegistry();
				await this.plugin.saveSettings();
				return;
			case "imageHeight":
				this.plugin.settings.imageHeight =
					typeof value === "string" && value.trim()
						? value.trim()
						: DEFAULT_SETTINGS.imageHeight;
				await this.plugin.saveSettings();
				return;
			case "animation":
				this.plugin.settings.animation = value as AnimationMode;
				await this.plugin.saveSettings();
				return;
			case "defaultSkinTone":
				this.plugin.settings.defaultSkinTone = normalizeSkinTone(Number(value));
				await this.plugin.saveSettings();
				return;
			case "enableSuggester":
				this.plugin.settings.enableSuggester = Boolean(value);
				await this.plugin.saveSettings();
				return;
			case "enableKaomoji":
				this.plugin.settings.enableKaomoji = Boolean(value);
				await this.refreshKaomoji();
				return;
			case "editingRenderMode":
				this.plugin.settings.editingRenderMode = value as EditingRenderMode;
				await this.plugin.saveSettings();
				return;
		}
	}

	override getSettingDefinitions(): SettingDefinitionItem[] {
		const builtIn = (kaomojiData as KaomojiFile).collections;
		const builtInItems: SettingDefinition[] = [];
		for (const collection of builtIn) {
			for (const symbol of collection.symbols) {
				builtInItems.push({
					name: symbol.char,
					desc: `${symbol.aliases.join(", ")} — ${collection.title}`,
					control: {
						type: "toggle",
						key: `${KAOMOJI_TOGGLE_KEY_PREFIX}${symbol.char}`,
					},
				});
			}
		}

		const skinToneOptions: Record<string, string> = {};
		for (const option of SKIN_TONE_OPTIONS) {
			skinToneOptions[String(option.value)] = option.label;
		}

		return [
			{
				name: "Emoji folder",
				desc: "Vault folder containing your emoji images. Each collection is a subfolder with an index.json; the filename without extension is the :shortcode: name.",
				control: {
					type: "text",
					key: "folderPath",
					placeholder: "emojis",
					defaultValue: DEFAULT_SETTINGS.folderPath,
				},
			},
			{
				name: "Image height",
				desc: "CSS height for rendered emoji, e.g. 28px or 1.4em.",
				control: {
					type: "text",
					key: "imageHeight",
					placeholder: "28px",
					defaultValue: DEFAULT_SETTINGS.imageHeight,
				},
			},
			{
				name: "Emoji animation",
				desc: "By default emoji are static. Hover plays the animation only while the pointer is over it.",
				control: {
					type: "dropdown",
					key: "animation",
					options: { never: "Never", hover: "On hover", always: "Always" },
					defaultValue: DEFAULT_SETTINGS.animation,
				},
			},
			{
				name: "Default skin tone",
				desc: "Skin tone for standard emojis by default. Clicking a tone tile in the picker inserts that tone once.",
				control: {
					type: "dropdown",
					key: "defaultSkinTone",
					options: skinToneOptions,
					defaultValue: String(DEFAULT_SETTINGS.defaultSkinTone),
				},
			},
			{
				name: "Show typeahead suggestions",
				desc: "Pop up a suggestion list while typing a shortcode.",
				control: {
					type: "toggle",
					key: "enableSuggester",
					defaultValue: DEFAULT_SETTINGS.enableSuggester,
				},
			},
			{
				name: "Show kaomoji",
				desc: "Built-in and custom kaomoji in search and the picker.",
				control: {
					type: "toggle",
					key: "enableKaomoji",
					defaultValue: DEFAULT_SETTINGS.enableKaomoji,
				},
			},
			{
				name: "Render while editing",
				desc: "Reading mode always renders regardless of this setting.",
				control: {
					type: "dropdown",
					key: "editingRenderMode",
					options: {
						always: "Always",
						livePreview: "Live Preview only",
						never: "Never",
					},
					defaultValue: DEFAULT_SETTINGS.editingRenderMode,
				},
			},
			{
				name: "Add kaomoji",
				desc: `Kaomoji text and comma-separated aliases. Max ${KAOMOJI_MAX_LENGTH} characters.`,
				render: (setting) => {
					setting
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
							button
								.setButtonText("Add")
								.setCta()
								.onClick(() => void this.addKaomoji()),
						);
				},
			},
			{
				type: "list",
				heading: "Custom kaomoji",
				emptyState: "No custom kaomoji yet.",
				items: this.plugin.settings.customKaomoji.map((item) => ({
					name: item.char,
					desc: item.aliases.join(", "),
				})),
				onDelete: (index) => {
					void this.deleteCustomKaomoji(index);
				},
			},
			{
				type: "group",
				heading: "Built-in kaomoji",
				search: {
					placeholder: "Filter kaomoji…",
					match: (def, query) => {
						const needle = query.trim().toLowerCase();
						if (!needle) return true;
						const desc = typeof def.desc === "string" ? def.desc : "";
						return `${def.name} ${desc}`.toLowerCase().includes(needle);
					},
				},
				items: builtInItems,
			},
			{
				name: "Refresh now",
				desc: `Сейчас загружено: ${this.plugin.registry.entries.length} эмодзи (${this.plugin.registry.customByShortcode.size} кастомных).`,
				render: (setting) => {
					setting.addButton((button) =>
						button.setButtonText("Refresh").onClick(() => void this.refreshNow()),
					);
				},
			},
		];
	}

	override display(): void {
		this.renderImperative();
	}

	private renderImperative(): void {
		const { containerEl } = this;
		containerEl.empty();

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

		new Setting(containerEl).setName("Custom kaomoji").setHeading();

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
					.addButton((button) => {
						this.setDestructive(button);
						button
							.setButtonText("Delete")
							.onClick(() => void this.deleteCustomKaomoji(index));
					});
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
			const heading = new Setting(details)
				.setName(collection.title)
				.setHeading().settingEl;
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
					row.el.toggle(matches);
					if (matches) {
						if (isDisabled) disabledVisible = true;
						else enabledVisible = true;
					}
				}

				disabledCount += groupDisabledCount;
				group.disabledSummary.setText(`Disabled (${groupDisabledCount})`);
				group.disabledDetails.toggle(groupDisabledCount !== 0);

				if (query) {
					group.heading.toggle(enabledVisible || disabledVisible);
					group.enabled.toggle(enabledVisible);
					group.disabledDetails.toggle(disabledVisible);
					group.disabledDetails.open = disabledVisible;
				} else {
					group.heading.show();
					group.enabled.show();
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
				button.setButtonText("Refresh").onClick(() => void this.refreshNow()),
			);
	}
}
