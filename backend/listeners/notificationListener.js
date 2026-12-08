const parcelEvents = require('../events/parcelEvents');

/**
 * Registers background notification listener for parcel-booked events.
 * Simulates a 2-second SMS dispatch without blocking the HTTP response.
 */
parcelEvents.on('parcel-booked', async ({ trackingId, destinationCity, email }) => {
  try {
    console.log(
      `[NOTIFY] start ${new Date().toISOString()} | Dispatching SMS for ${trackingId} (${destinationCity}) to ${email}`
    );
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(
      `[NOTIFY] done  ${new Date().toISOString()} | SMS delivered for ${trackingId}`
    );
  } catch (err) {
    console.error(`[NOTIFY] error ${new Date().toISOString()} |`, err.message);
  }
});
