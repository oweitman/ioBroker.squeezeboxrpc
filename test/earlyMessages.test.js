// @ts-nocheck The adapter and server doubles only implement methods used by this test.
'use strict';

const { expect } = require('chai');
const { EventEmitter } = require('node:events');
const proxyquire = require('proxyquire').noCallThru();

describe('early adapter messages', () => {
    it('answers messages received before onReady initializes the server', async () => {
        const messages = [];
        class FakeAdapter extends EventEmitter {
            constructor() {
                super();
                this.log = { debug() {}, error() {} };
            }
            setState() {}
            subscribeStates() {}
        }
        class FakeServer {
            processMessages(message) {
                messages.push(message);
            }
        }
        const createAdapter = proxyquire('../squeezeboxrpc', {
            '@iobroker/adapter-core': { Adapter: FakeAdapter, I18n: { init: async () => {} } },
            './lib/iosbserver': FakeServer,
            './lib/help': { COMMANDS: [], HELP: '' },
            './lib/playerStateMigration': { migrateAllPlayerStates: async () => {} },
        });
        const adapter = createAdapter();
        const message = { command: 'getPlayerNames', message: {}, callback: { id: 1 } };

        await adapter.onMessage(message);
        expect(messages).to.be.empty;

        await adapter.onReady();
        expect(messages).to.deep.equal([message]);
    });
});
