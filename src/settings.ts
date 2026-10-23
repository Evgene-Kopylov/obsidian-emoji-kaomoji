import { Notice, PluginSettingTab, Setting, type App } from "obsidian";
import { DEFAULT_SETTINGS } from "./constants";
import type CustomEmojiPlugin from "./main";
import type { AnimationMode, EditingRenderMode } from "./types";

export class CustomEmojiSettingTab extends PluginSettingTab {
	private readonly plugin: CustomEmojiPlugin;

	constructor(app: App, plugin: CustomEmojiPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	override display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl("h2", { text: "Local Custom Emojis" });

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
			.setName("Show typeahead suggestions")
			.setDesc("Pop up a suggestion list while typing a shortcode.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.enableSuggester).onChange(async (value) => {
					this.plugin.settings.enableSuggester = value;
					await this.plugin.saveSettings();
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
