'use strict';

const PLAYER_STATE_COMMON = {
    Playername: { role: 'media.player.name' },
    Connected: { type: 'boolean', role: 'indicator.reachable' },
    btnForward: { role: 'button.next' },
    btnRewind: { role: 'button.prev' },
    PlaylistShuffle: { role: 'media.shuffle.mode' },
};

async function migrateState(adapter, id, object) {
    const stateName = id.slice(id.lastIndexOf('.') + 1);
    const expected = PLAYER_STATE_COMMON[stateName];
    if (!expected || object?.type !== 'state') {
        return;
    }
    const changes = Object.fromEntries(
        Object.entries(expected).filter(([key, value]) => object.common?.[key] !== value),
    );
    if (Object.keys(changes).length) {
        await adapter.extendObjectAsync(id, { common: changes });
    }
    if (stateName === 'Connected') {
        const state = await adapter.getStateAsync(id);
        if (state && (state.val === 0 || state.val === 1)) {
            await adapter.setStateAsync(id, state.val === 1, true);
        }
    }
}

/**
 * Migrate the states of one player when it becomes active.
 *
 * @param adapter - The ioBroker adapter.
 * @param playerName - The sanitized player name.
 */
async function migratePlayerStates(adapter, playerName) {
    for (const stateName of Object.keys(PLAYER_STATE_COMMON)) {
        const id = `Players.${playerName}.${stateName}`;
        const object = await adapter.getObjectAsync(id);
        if (object) {
            await migrateState(adapter, id, object);
        }
    }
}

/**
 * Migrate existing player states at adapter startup, including offline players.
 *
 * @param adapter - The ioBroker adapter.
 */
async function migrateAllPlayerStates(adapter) {
    const prefix = `${adapter.namespace}.Players.`;
    const objects = await adapter.getObjectListAsync({ startkey: prefix, endkey: `${prefix}\u9999` });
    for (const row of objects.rows) {
        const relativeId = row.id.slice(adapter.namespace.length + 1);
        const parts = relativeId.split('.');
        if (parts.length === 3 && parts[0] === 'Players' && PLAYER_STATE_COMMON[parts[2]]) {
            await migrateState(adapter, relativeId, row.value);
        }
    }
}

module.exports = { migratePlayerStates, migrateAllPlayerStates };
