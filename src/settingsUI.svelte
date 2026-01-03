<script lang="ts">
    import SettingPanel from "./libs/components/setting-panel.svelte";
    import type {Settings, SettingsUIGroup} from "./settings";

    export let settings: Settings
    export let groups: SettingsUIGroup[];
    export let i18n: Record<string, any>;
    export let onSave: () => void;
    export let onCancel: () => void;

    let focusGroupID = groups[0].id;

    // Track settings values for reactive updates
    let settingsValues: { [key: string]: any } = {};
    
    // Initialize settings values
    for (const group of groups) {
        for (const item of group.items) {
            settingsValues[item.key] = item.value;
        }
    }

    // Reactive: compute group statuses whenever settingsValues changes
    $: groupStatuses = groups.map(group => {
        if (!group.activeWhen) return null;
        const active = settingsValues[group.activeWhen.key] === group.activeWhen.value;
        return {
            active,
            label: active ? group.activeWhen.activeLabel : group.activeWhen.inactiveLabel
        };
    });

    /********** Events **********/
    interface ChangeEvent {
        group: string;
        key: string;
        value: any;
    }

    const onChanged = ({ detail }: CustomEvent<ChangeEvent>) => {
        settings.set(detail.key, detail.value);
        // Update local tracking for reactive UI updates
        settingsValues = { ...settingsValues, [detail.key]: detail.value };
    };
</script>

<div class="settings-panel fn__flex-1 fn__flex">
    <div class="settings-main fn__flex-1 fn__flex config__panel">
        <ul class="b3-tab-bar b3-list b3-list--background">
            {#each groups as group, i}
                <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
                <li
                        data-name="editor"
                        class:b3-list-item--focus={group.id === focusGroupID}
                        class="b3-list-item"
                        on:click={() => {
                        focusGroupID = group.id;
                    }}
                        on:keydown={() => {}}
                >
                    <span class="b3-list-item__text">{group.name}</span>
                    {#if groupStatuses[i]}
                        <span class="tab-status-dot" class:active={groupStatuses[i].active} class:inactive={!groupStatuses[i].active}></span>
                    {/if}
                </li>
            {/each}
        </ul>
        <div class="config__tab-wrap">
            {#each groups as group, i}
                <SettingPanel
                        group={group.name}
                        settingItems={group.items}
                        display={focusGroupID === group.id}
                        on:changed={onChanged}
                        on:click={({ detail }) => { console.debug("Click:", detail.key); }}
                >
                    <div class="section-header">
                        <div class="fn__flex b3-label tip-text">
                            {group.tip}
                        </div>
                        {#if groupStatuses[i]}
                            <div class="status-banner" class:active={groupStatuses[i].active} class:inactive={!groupStatuses[i].active}>
                                <span class="status-icon">{groupStatuses[i].active ? '✓' : '○'}</span>
                                <span class="status-label">{groupStatuses[i].label}</span>
                            </div>
                        {/if}
                    </div>
                </SettingPanel>
            {/each}
        </div>
    </div>

    <!-- Action buttons -->
    <div class="settings-actions">
        <button class="b3-button b3-button--cancel" on:click={onCancel}>
            {i18n.docSettings.cancel}
        </button>
        <button class="b3-button b3-button--text" on:click={onSave}>
            {i18n.settings.save}
        </button>
    </div>
</div>

<style lang="scss">
    .settings-panel {
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .settings-main {
        flex: 1;
        overflow: hidden;
    }

    .config__panel {
        height: 100%;
    }

    .config__panel > ul > li {
        padding-left: 1rem;
        position: relative;
    }

    .tab-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-left: 8px;
        flex-shrink: 0;
        margin-right: 0.5em;

        &.active {
            background: #4caf50;
            box-shadow: 0 0 4px rgba(76, 175, 80, 0.5);
        }

        &.inactive {
            background: var(--b3-theme-on-surface-light);
            opacity: 0.4;
        }
    }

    .section-header {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .tip-text {
        margin-bottom: 0;
    }

    .status-banner {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 6px;
        font-size: 13px;
        font-weight: 500;
        margin: 16px 24px 16px 24px;

        &.active {
            background: rgba(76, 175, 80, 0.1);
            border: 1px solid rgba(76, 175, 80, 0.3);
            color: #4caf50;
        }

        &.inactive {
            background: rgba(158, 158, 158, 0.1);
            border: 1px solid rgba(158, 158, 158, 0.2);
            color: var(--b3-theme-on-surface-light);
        }
    }

    .status-icon {
        font-size: 14px;
    }

    .status-label {
        flex: 1;
    }

    .settings-actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        padding: 16px;
        border-top: 1px solid var(--b3-border-color);
        background: var(--b3-theme-background);
    }
</style>
