const EventEmitter = require('events');

/**
 * Custom EventEmitter for asynchronous parcel lifecycle events.
 */
class ParcelEvents extends EventEmitter {}

module.exports = new ParcelEvents();
