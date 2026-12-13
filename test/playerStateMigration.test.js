'use strict';

const { expect } = require('chai');
const { migrateAllPlayerStates, migratePlayerStates } = require('../lib/playerStateMigration');

describe('player state migration', () => {
    function fixture() {
        const objects = new Map([
            ['Players.Living_Room.Playername', { type: 'state', common: { role: 'info.name', type: 'string' } }],
            ['Players.Living_Room.Connected', { type: 'state', common: { role: 'value', type: 'number' } }],
            ['Players.Living_Room.btnForward', { type: 'state', common: { role: 'button.forward', type: 'boolean' } }],
            ['Players.Living_Room.btnRewind', { type: 'state', common: { role: 'button.reverse', type: 'boolean' } }],
            ['Players.Living_Room.PlaylistShuffle', { type: 'state', common: { role: 'media.mode.shuffle', type: 'number' } }],
        ]);
        const writes = [];
        const adapter = {
            namespace: 'squeezeboxrpc.0',
            getObjectListAsync: async () => ({
                rows: [...objects].map(([id, value]) => ({ id: `squeezeboxrpc.0.${id}`, value })),
            }),
            getObjectAsync: async id => objects.get(id),
            extendObjectAsync: async (id, patch) => {
                writes.push(['object', id, patch]);
                const object = objects.get(id);
                if (!object) {
                    throw new Error(`Missing test object: ${id}`);
                }
                Object.assign(object.common, patch.common);
            },
            getStateAsync: async () => ({ val: 1 }),
            setStateAsync: async (...args) => writes.push(['state', ...args]),
        };
        return { adapter, writes };
    }

    it('updates existing player metadata and converts the stored connection value at startup', async () => {
        const { adapter, writes } = fixture();
        await migrateAllPlayerStates(adapter);
        expect(writes).to.deep.include([
            'object',
            'Players.Living_Room.Connected',
            {
                common: { type: 'boolean', role: 'indicator.reachable' },
            },
        ]);
        expect(writes).to.deep.include(['state', 'Players.Living_Room.Connected', true, true]);
        expect(writes).to.deep.include([
            'object',
            'Players.Living_Room.PlaylistShuffle',
            { common: { role: 'media.shuffle.mode' } },
        ]);
        expect(writes.filter(write => write[0] === 'object')).to.have.length(5);
    });

    it('checks a reactivated player and skips metadata already migrated', async () => {
        const { adapter, writes } = fixture();
        await migratePlayerStates(adapter, 'Living_Room');
        writes.length = 0;
        await migratePlayerStates(adapter, 'Living_Room');
        expect(writes.filter(write => write[0] === 'object')).to.be.empty;
    });
});
