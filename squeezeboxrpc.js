'use strict';

/*
 * Created with @iobroker/create-adapter v2.6.3
 */

// The adapter-core module gives you access to the core ioBroker functions
// you need to create an adapter
const utils = require('@iobroker/adapter-core');
const { join } = require('node:path');
let squeezeboxServer;

const IoSbServerRequire = require(`${__dirname}/lib/iosbserver`);
const { COMMANDS, HELP } = require(`${__dirname}/lib/help`);
const { migrateAllPlayerStates } = require(`${__dirname}/lib/playerStateMigration`);

class Squeezeboxrpc extends utils.Adapter {
    /**
     * @param [options] - object with options
     */
    constructor(options) {
        super({
            ...options,
            name: 'squeezeboxrpc',
        });
        this.on('ready', this.onReady.bind(this));
        this.on('stateChange', this.onStateChange.bind(this));
        this.on('unload', this.onUnload.bind(this));
        this.on('message', this.onMessage.bind(this));
        this.serverInitialization = null;
        this.pendingMessages = [];
    }

    /**
     * Is called when databases are connected and adapter received configuration.
     */
    async onReady() {
        // Initialize your adapter here

        try {
            await migrateAllPlayerStates(this);
        } catch (error) {
            this.log.error(`Player state migration failed: ${error instanceof Error ? error.message : String(error)}`);
        }

        // Reset the connection indicator during startup
        this.setState('info.connection', false, true);

        // In order to get state updates, you need to subscribe to them. The following line adds a subscription for our variable we have created above.
        this.subscribeStates('*');
        // Initialize your adapter here
        if (!squeezeboxServer) {
            this.serverInitialization ||= (async () => {
                this.log.debug('main onReady open squeezeboxrpc');
                await utils.I18n.init(join(__dirname, 'lib'), this);

                squeezeboxServer = new IoSbServerRequire(this, utils.I18n);
                this.subscribeStates('*');
            })();
            await this.serverInitialization;
            for (const message of this.pendingMessages.splice(0)) {
                squeezeboxServer.processMessages(message);
            }
        }
    }

    /**
     * Is called when adapter shuts down - callback has to be called under any circumstances!
     *
     * @param callback - call back function
     */
    onUnload(callback) {
        try {
            squeezeboxServer?.closeConnections();
            callback();
        } catch {
            callback();
        }
    }
    async onMessage(obj) {
        if (obj?.command === 'help') {
            // A description of all commands and states for AI agents and script authors, also while LMS is offline
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, { help: HELP, commands: COMMANDS }, obj.callback);
            }
            return;
        }
        if (typeof obj === 'object' && obj.message) {
            if (!this.serverInitialization) {
                this.pendingMessages.push(obj);
                return;
            }
            await this.serverInitialization;
            squeezeboxServer?.processMessages(obj);
        }
    }
    /**
     * Is called if a subscribed state changes
     *
     * @param id - state id
     * @param state - new state
     */
    onStateChange(id, state) {
        if (state) {
            // The state was changed
            if (squeezeboxServer) {
                squeezeboxServer.stateChange(id, state);
            }
        }
    }
}

if (require.main !== module) {
    // Export the constructor in compact mode
    /**
     * @param [options] - object with options
     */
    module.exports = options => new Squeezeboxrpc(options);
} else {
    // otherwise start the instance directly
    new Squeezeboxrpc();
}
