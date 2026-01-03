import SpellCheckPlugin from "@/index";
import { getBlockByID, getFile, putFile } from "@/api";
import { Dialog } from "siyuan";
import DocumentSettingsUI from "@/DocumentSettingsUI.svelte";
import { LanguageTool } from "@/languagetool";
import { Language } from "@/spellChecker";

export type DocumentSettingsData = {
    enabled?: boolean;
    language?: string;
};

export type SettingsStorage = {
    documents: { [id: string]: DocumentSettingsData };
    notebooks: { [id: string]: DocumentSettingsData };
};

export type ResolvedSettings = {
    enabled: boolean;
    language: string;
};

export type HierarchyItem = {
    id: string;
    type: 'document' | 'notebook';
    name: string;
    settings: DocumentSettingsData;
};

export class DocumentSettings {
    private static STORAGE_FILE = '/data/storage/petal/syspell/document-settings.json';

    private plugin: SpellCheckPlugin;
    private storage: SettingsStorage;
    private languages: Language[] = [];

    constructor(plugin: SpellCheckPlugin) {
        this.plugin = plugin;
        this.storage = { documents: {}, notebooks: {} };
    }

    public async load(): Promise<void> {
        try {
            const data = await getFile(DocumentSettings.STORAGE_FILE);
            if (data && typeof data === 'object' && !data.code) {
                this.storage = data as SettingsStorage;
                // Ensure both keys exist
                if (!this.storage.documents) this.storage.documents = {};
                if (!this.storage.notebooks) this.storage.notebooks = {};
            }
        } catch (e) {
            console.debug('DocumentSettings: No existing storage file, starting fresh');
            this.storage = { documents: {}, notebooks: {} };
        }

        // Preload languages
        this.languages = await new LanguageTool(null).getLanguages();
    }

    public async save(): Promise<void> {
        const blob = new Blob([JSON.stringify(this.storage, null, 2)], { type: 'application/json' });
        await putFile(DocumentSettings.STORAGE_FILE, false, blob);
    }

    public getLanguages(): Language[] {
        return this.languages;
    }

    public getDocumentSettings(docId: string): DocumentSettingsData {
        return this.storage.documents[docId] || {};
    }

    public getNotebookSettings(notebookId: string): DocumentSettingsData {
        return this.storage.notebooks[notebookId] || {};
    }

    public async setDocumentSettings(docId: string, settings: DocumentSettingsData): Promise<void> {
        if (settings.enabled === undefined && settings.language === undefined) {
            delete this.storage.documents[docId];
        } else {
            this.storage.documents[docId] = settings;
        }
        await this.save();
    }

    public async setNotebookSettings(notebookId: string, settings: DocumentSettingsData): Promise<void> {
        if (settings.enabled === undefined && settings.language === undefined) {
            delete this.storage.notebooks[notebookId];
        } else {
            this.storage.notebooks[notebookId] = settings;
        }
        await this.save();
    }

    /**
     * Get the hierarchy chain for a document (document → parent docs → notebook → global)
     */
    public async getHierarchy(docId: string): Promise<HierarchyItem[]> {
        const hierarchy: HierarchyItem[] = [];

        // Get block info to find path and notebook
        const block = await getBlockByID(docId);
        if (!block) {
            return hierarchy;
        }

        const notebookId = block.box;
        const docPath = block.path; // e.g., "/parent/child.sy"

        // Parse the path to get all parent document IDs
        // Path format: /parent-doc-id/child-doc-id.sy
        const pathParts = docPath.split('/').filter(p => p && p !== '');

        // Get all documents in the hierarchy
        const docIds: string[] = [];
        for (const part of pathParts) {
            // Remove .sy extension if present
            const id = part.replace('.sy', '');
            docIds.push(id);
        }

        // Build hierarchy from current document up to root
        // docIds is ordered from root to current, we want current to root
        for (let i = docIds.length - 1; i >= 0; i--) {
            const id = docIds[i];
            const docBlock = await getBlockByID(id);
            const name = docBlock?.content || id;

            hierarchy.push({
                id: id,
                type: 'document',
                name: name,
                settings: this.getDocumentSettings(id)
            });
        }

        // Add notebook
        const notebooks = window.siyuan.notebooks || [];
        const notebook = notebooks.find((n: { id: string }) => n.id === notebookId);
        hierarchy.push({
            id: notebookId,
            type: 'notebook',
            name: notebook?.name || notebookId,
            settings: this.getNotebookSettings(notebookId)
        });

        return hierarchy;
    }

    /**
     * Resolve the effective settings for a document by walking up the hierarchy
     */
    public async resolveSettings(docId: string): Promise<ResolvedSettings> {
        const globalEnabled = this.plugin.settings.get('enabledByDefault');
        const globalLanguage = this.plugin.settings.get('defaultLanguage');

        const hierarchy = await this.getHierarchy(docId);

        let enabled: boolean | undefined = undefined;
        let language: string | undefined = undefined;

        // Walk the hierarchy from document to notebook
        for (const item of hierarchy) {
            if (enabled === undefined && item.settings.enabled !== undefined) {
                enabled = item.settings.enabled;
            }
            if (language === undefined && item.settings.language !== undefined) {
                language = item.settings.language;
            }
            // If both are resolved, we can stop early
            if (enabled !== undefined && language !== undefined) {
                break;
            }
        }

        // Fall back to global settings
        return {
            enabled: enabled !== undefined ? enabled : globalEnabled,
            language: language !== undefined ? language : globalLanguage
        };
    }

    /**
     * Resolve settings for a notebook (just notebook settings + global)
     */
    public resolveNotebookSettings(notebookId: string): ResolvedSettings {
        const globalEnabled = this.plugin.settings.get('enabledByDefault');
        const globalLanguage = this.plugin.settings.get('defaultLanguage');
        const notebookSettings = this.getNotebookSettings(notebookId);

        return {
            enabled: notebookSettings.enabled !== undefined ? notebookSettings.enabled : globalEnabled,
            language: notebookSettings.language !== undefined ? notebookSettings.language : globalLanguage
        };
    }

    /**
     * Open the settings dialog for a document or notebook
     */
    public async openSettingsDialog(id: string, isNotebook: boolean): Promise<void> {
        const currentSettings = isNotebook
            ? this.getNotebookSettings(id)
            : this.getDocumentSettings(id);

        let name: string;
        let hierarchy: HierarchyItem[] = [];

        if (isNotebook) {
            const notebooks = window.siyuan.notebooks || [];
            const notebook = notebooks.find((n: { id: string }) => n.id === id);
            name = notebook?.name || id;
        } else {
            const block = await getBlockByID(id);
            name = block?.content || id;
            hierarchy = await this.getHierarchy(id);
        }

        const dialog = new Dialog({
            title: `${this.plugin.i18nx.docSettings.title}: ${name}`,
            content: `<div id="DocumentSettingsPanel" style="height: 100%;"></div>`,
            width: '600px',
            height: '70%',
            destroyCallback: () => {
                panel.$destroy();
            }
        });

        const panel = new DocumentSettingsUI({
            target: dialog.element.querySelector('#DocumentSettingsPanel'),
            props: {
                i18n: this.plugin.i18nx,
                id: id,
                isNotebook: isNotebook,
                currentSettings: { ...currentSettings },
                hierarchy: hierarchy,
                languages: this.languages,
                globalSettings: {
                    enabled: this.plugin.settings.get('enabledByDefault'),
                    language: this.plugin.settings.get('defaultLanguage')
                },
                onSave: async (settings: DocumentSettingsData) => {
                    if (isNotebook) {
                        await this.setNotebookSettings(id, settings);
                    } else {
                        await this.setDocumentSettings(id, settings);
                    }
                    dialog.destroy();
                    location.reload();
                },
                onCancel: () => {
                    dialog.destroy();
                }
            }
        });
    }
}

