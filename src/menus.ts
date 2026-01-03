import { showMessage, subMenu } from 'siyuan';
import SpellCheckPlugin from "@/index";

export class Menus {

    private plugin: SpellCheckPlugin

    public constructor(plugin: SpellCheckPlugin) {
        this.plugin = plugin
    }

    public addCorrectionsToParagraphMenu(blockID: string, suggestionNumber: number, menu: subMenu) {

        const storedBlock = this.plugin.suggestions.getStorage()[blockID]
        if (suggestionNumber == -1) {
            return
        }
        void this.plugin.analytics.sendEvent('menu-open-wrong');

        let suggestion = storedBlock.suggestions[suggestionNumber]
        menu.addItem({
            icon: 'info',
            label: suggestion.shortMessage == '' ? suggestion.message : suggestion.shortMessage,
            click: async () => {
                showMessage(suggestion.message, 5000, 'info')
                void this.plugin.analytics.sendEvent('menu-click-info');
            }
        })

        if (suggestion.typeName == 'UnknownWord') {
            // add to dictionary
            menu.addItem({
                icon: 'add',
                label: this.plugin.i18nx.textMenu.addToDictionary,
                click: async () => {
                    void this.plugin.analytics.sendEvent('menu-click-add-to-dictionary');
                    const word = this.plugin.suggestions.suggestionToWrongText(suggestion, blockID)
                    await this.plugin.settings.addToDictionary(word)
                    showMessage(this.plugin.i18nx.textMenu.addedToDictionary + word, 5000, 'info')
                    await this.plugin.suggestions.renderSuggestions(blockID)
                }
            })
        }

        // corrections
        suggestion.replacements.forEach((replacement: string, correctionNumber: number) => {
            menu.addItem({
                icon: 'spellcheck',
                label: replacement,
                click: async () => {
                    void this.plugin.analytics.sendEvent('menu-click-correct', {
                        'type': suggestion.typeName
                    });
                    if (this.plugin.settings.get('experimentalCorrect')) {
                        void this.plugin.suggestions.correctSuggestion(blockID, suggestionNumber, correctionNumber)
                    } else {
                        void navigator.clipboard.writeText(replacement)
                        showMessage(this.plugin.i18nx.errors.correctionNotEnabled, 5000, 'info')
                    }
                }
            })
        })

    }

    public async addSettingsToDocMenu(id: string, isNotebook: boolean, menu: subMenu) {

        menu.addItem({
            icon: 'spellcheck',
            label: this.plugin.i18nx.settings.settings,
            click: async () => {
                void this.plugin.analytics.sendEvent('docmenu-click-settings');
                await this.plugin.documentSettings.openSettingsDialog(id, isNotebook);
            }
        })

    }

}
