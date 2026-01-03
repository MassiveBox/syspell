<script lang="ts">
    import type { DocumentSettingsData, HierarchyItem, ResolvedSettings } from "./documentSettings";
    import type { Language } from "./spellChecker";
    import Form from "./libs/components/Form";

    export let i18n: Record<string, any>;
    export let id: string; // eslint-disable-line @typescript-eslint/no-unused-vars
    export let isNotebook: boolean;
    export let currentSettings: DocumentSettingsData;
    export let hierarchy: HierarchyItem[];
    export let languages: Language[];
    export let globalSettings: ResolvedSettings;
    export let onSave: (settings: DocumentSettingsData) => Promise<void>;
    export let onCancel: () => void;

    // Local state for editing
    let enabledValue: string = currentSettings.enabled === undefined 
        ? 'inherit' 
        : (currentSettings.enabled ? 'enabled' : 'disabled');
    
    let languageValue: string = currentSettings.language === undefined 
        ? 'inherit' 
        : currentSettings.language;

    // Build language options
    let languageOptions: { [key: string]: string } = { inherit: i18n.docSettings.inherit };
    languageOptions['auto'] = i18n.docSettings.autodetect;
    for (const lang of languages) {
        languageOptions[lang.longCode] = `${lang.name} [${lang.longCode}]`;
    }

    // Build enabled options
    const enabledOptions = {
        inherit: i18n.docSettings.inherit,
        enabled: i18n.docSettings.enabled,
        disabled: i18n.docSettings.disabled
    };

    // Find where each setting is inherited from
    function findEnabledSource(): { value: boolean; source: string; sourceType: 'document' | 'notebook' | 'global' } {
        for (let i = 1; i < hierarchy.length; i++) {
            if (hierarchy[i].settings.enabled !== undefined) {
                return {
                    value: hierarchy[i].settings.enabled,
                    source: hierarchy[i].name,
                    sourceType: hierarchy[i].type
                };
            }
        }
        return {
            value: globalSettings.enabled,
            source: i18n.docSettings.globalSettings,
            sourceType: 'global'
        };
    }

    function findLanguageSource(): { value: string; source: string; sourceType: 'document' | 'notebook' | 'global' } {
        for (let i = 1; i < hierarchy.length; i++) {
            if (hierarchy[i].settings.language !== undefined) {
                return {
                    value: hierarchy[i].settings.language,
                    source: hierarchy[i].name,
                    sourceType: hierarchy[i].type
                };
            }
        }
        return {
            value: globalSettings.language,
            source: i18n.docSettings.globalSettings,
            sourceType: 'global'
        };
    }

    // For notebooks, inheritance is simpler (only from global)
    $: enabledSource = isNotebook 
        ? { value: globalSettings.enabled, source: i18n.docSettings.globalSettings, sourceType: 'global' as const }
        : findEnabledSource();
    $: languageSource = isNotebook
        ? { value: globalSettings.language, source: i18n.docSettings.globalSettings, sourceType: 'global' as const }
        : findLanguageSource();

    function handleSave() {
        const settings: DocumentSettingsData = {};
        
        if (enabledValue !== 'inherit') {
            settings.enabled = enabledValue === 'enabled';
        }
        
        if (languageValue !== 'inherit') {
            settings.language = languageValue;
        }
        
        onSave(settings);
    }

    function handleEnabledChange(event: CustomEvent<{ key: string; value: string }>) {
        enabledValue = event.detail.value;
    }

    function handleLanguageChange(event: CustomEvent<{ key: string; value: string }>) {
        languageValue = event.detail.value;
    }

    function formatLanguage(lang: string): string {
        if (lang === 'auto') return i18n.docSettings.autodetect;
        return lang;
    }

    function getSourceIcon(sourceType: 'document' | 'notebook' | 'global'): string {
        switch (sourceType) {
            case 'document': return '📄';
            case 'notebook': return '📓';
            case 'global': return '⚙️';
        }
    }
</script>

<div class="doc-settings-panel fn__flex-1">
    <div class="doc-settings-content">
        <!-- Description -->
        <div class="b3-label">
            <div class="description">
                {@html isNotebook ? i18n.docSettings.notebookTip : i18n.docSettings.documentTip}
            </div>
        </div>

        <!-- Enabled setting -->
        <Form.Wrap
            title={i18n.docSettings.enabledTitle}
            description={i18n.docSettings.enabledDescription}
        >
            <Form.Input
                type="select"
                key="enabled"
                bind:value={enabledValue}
                options={enabledOptions}
                on:changed={handleEnabledChange}
            />
        </Form.Wrap>

        {#if enabledValue === 'inherit'}
            <div class="inherit-info">
                <span class="source-chain">
                    <span class="source-icon">{getSourceIcon(enabledSource.sourceType)}</span>
                    <span class="source-name">{enabledSource.source}</span>
                    <span class="source-arrow">→</span>
                    <span class="source-value" class:value-enabled={enabledSource.value} class:value-disabled={!enabledSource.value}>
                        {enabledSource.value ? i18n.docSettings.enabled : i18n.docSettings.disabled}
                    </span>
                </span>
            </div>
        {/if}

        <!-- Language setting -->
        <Form.Wrap
            title={i18n.docSettings.languageTitle}
            description={i18n.docSettings.languageDescription}
        >
            <Form.Input
                type="select"
                key="language"
                bind:value={languageValue}
                options={languageOptions}
                on:changed={handleLanguageChange}
            />
        </Form.Wrap>

        {#if languageValue === 'inherit'}
            <div class="inherit-info">
                <span class="source-chain">
                    <span class="source-icon">{getSourceIcon(languageSource.sourceType)}</span>
                    <span class="source-name">{languageSource.source}</span>
                    <span class="source-arrow">→</span>
                    <span class="source-value value-lang">
                        {formatLanguage(languageSource.value)}
                    </span>
                </span>
            </div>
        {/if}

        <!-- Inheritance explanation (for documents only) -->
        {#if !isNotebook && hierarchy.length > 1}
            <div class="hierarchy-section">
                <details class="hierarchy-details">
                    <summary class="hierarchy-summary">{i18n.docSettings.hierarchyTitle}</summary>
                    <div class="hierarchy-explanation">
                        {i18n.docSettings.hierarchyExplanation}
                    </div>
                    <div class="hierarchy-list">
                        {#each hierarchy as item, i}
                            {@const hasSettings = item.settings.enabled !== undefined || item.settings.language !== undefined}
                            <div class="hierarchy-item" class:current={i === 0} class:has-settings={hasSettings}>
                                <span class="hierarchy-icon">{item.type === 'notebook' ? '📓' : '📄'}</span>
                                <span class="hierarchy-name">{item.name}</span>
                                {#if hasSettings}
                                    <span class="hierarchy-overrides">
                                        {#if item.settings.enabled !== undefined}
                                            <span class="override-badge" class:override-enabled={item.settings.enabled} class:override-disabled={!item.settings.enabled}>
                                                {item.settings.enabled ? i18n.docSettings.on : i18n.docSettings.off}
                                            </span>
                                        {/if}
                                        {#if item.settings.language !== undefined}
                                            <span class="override-badge override-lang">{item.settings.language}</span>
                                        {/if}
                                    </span>
                                {:else}
                                    <span class="hierarchy-inherits">{i18n.docSettings.inheritsAll}</span>
                                {/if}
                            </div>
                            {#if i < hierarchy.length - 1}
                                <div class="hierarchy-arrow">↓</div>
                            {/if}
                        {/each}
                        <div class="hierarchy-arrow">↓</div>
                        <div class="hierarchy-item global">
                            <span class="hierarchy-icon">⚙️</span>
                            <span class="hierarchy-name">{i18n.docSettings.globalSettings}</span>
                            <span class="hierarchy-overrides">
                                <span class="override-badge" class:override-enabled={globalSettings.enabled} class:override-disabled={!globalSettings.enabled}>
                                    {globalSettings.enabled ? i18n.docSettings.on : i18n.docSettings.off}
                                </span>
                                <span class="override-badge override-lang">{globalSettings.language}</span>
                            </span>
                        </div>
                    </div>
                </details>
            </div>
        {/if}
    </div>

    <!-- Action buttons -->
    <div class="doc-settings-actions">
        <button class="b3-button b3-button--cancel" on:click={onCancel}>
            {i18n.docSettings.cancel}
        </button>
        <button class="b3-button b3-button--text" on:click={handleSave}>
            {i18n.docSettings.save}
        </button>
    </div>
</div>

<style lang="scss">
    .doc-settings-panel {
        display: flex;
        flex-direction: column;
        height: 100%;
        padding: 16px;
        box-sizing: border-box;
    }

    .doc-settings-content {
        flex: 1;
        overflow-y: auto;
    }

    .description {
        color: var(--b3-theme-on-surface);
        font-size: 14px;
        line-height: 1.5;
        margin-bottom: 16px;
    }

    .inherit-info {
        display: flex;
        align-items: center;
        padding: 10px 14px;
        margin: -8px 0 16px 0;
        background: var(--b3-theme-surface);
        border-radius: 6px;
        border-left: 3px solid var(--b3-theme-primary);
    }

    .source-chain {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
    }

    .source-icon {
        font-size: 16px;
    }

    .source-name {
        color: var(--b3-theme-on-surface);
        font-weight: 500;
    }

    .source-arrow {
        color: var(--b3-theme-on-surface-light);
    }

    .source-value {
        padding: 3px 10px;
        border-radius: 4px;
        font-weight: 600;
        font-size: 12px;

        &.value-enabled {
            background: rgba(76, 175, 80, 0.15);
            color: #4caf50;
        }

        &.value-disabled {
            background: rgba(244, 67, 54, 0.15);
            color: #f44336;
        }

        &.value-lang {
            background: rgba(33, 150, 243, 0.15);
            color: #2196f3;
        }
    }

    .hierarchy-section {
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px solid var(--b3-border-color);
    }

    .hierarchy-details {
        cursor: pointer;
    }

    .hierarchy-summary {
        font-weight: 600;
        color: var(--b3-theme-on-surface-light);
        font-size: 13px;
        padding: 8px 0;
        user-select: none;

        &:hover {
            color: var(--b3-theme-primary);
        }
    }

    .hierarchy-explanation {
        font-size: 12px;
        color: var(--b3-theme-on-surface-light);
        margin-bottom: 12px;
        line-height: 1.5;
    }

    .hierarchy-list {
        font-size: 13px;
        background: var(--b3-theme-surface);
        padding: 12px;
        border-radius: 6px;
    }

    .hierarchy-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 4px;

        &.current {
            background: rgba(var(--b3-theme-primary-rgb), 0.1);
            font-weight: 600;
        }

        &.has-settings {
            border-left: 2px solid var(--b3-theme-primary);
        }

        &.global {
            background: var(--b3-theme-background);
            margin-top: 4px;
        }
    }

    .hierarchy-arrow {
        text-align: center;
        color: var(--b3-theme-on-surface-light);
        font-size: 12px;
        padding: 2px 0;
    }

    .hierarchy-icon {
        font-size: 14px;
    }

    .hierarchy-name {
        flex: 1;
    }

    .hierarchy-inherits {
        font-size: 11px;
        color: var(--b3-theme-on-surface-light);
        font-style: italic;
    }

    .hierarchy-overrides {
        display: flex;
        gap: 4px;
    }

    .override-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 3px;
        font-size: 11px;
        font-weight: 500;

        &.override-enabled {
            background: rgba(76, 175, 80, 0.2);
            color: #4caf50;
        }

        &.override-disabled {
            background: rgba(244, 67, 54, 0.2);
            color: #f44336;
        }

        &.override-lang {
            background: rgba(33, 150, 243, 0.2);
            color: #2196f3;
        }
    }

    .doc-settings-actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        padding-top: 16px;
        border-top: 1px solid var(--b3-border-color);
        margin-top: 16px;
    }
</style>
