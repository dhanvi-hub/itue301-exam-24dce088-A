const express = require('express');
const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');
const parcelEvents = require('../events/parcelEvents');

const router = express.Router();

const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

/**
 * Computes parcel charge on the server from weight and serviceType.
 */
function calculateCharge(weightKg, serviceType) {
  const base = 50 + 20 * weightKg;
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  return Math.round(base * multiplier);
}

/**
 * Generates a unique SwiftParcel tracking ID.
 */
function generateTrackingId() {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `SP${Date.now()}${randomDigits}`;
}

/**
 * POST /api/v1/parcels
 * Books a parcel for the logged-in customer, computes charge server-side,
 * emits parcel-booked asynchronously, and responds with 201 immediately.
 */
router.post('/', authGuard, validateParcel, async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType = 'standard' } = req.body;

    const hub = await Hub.findById(originHubId);
    if (!hub || !hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Origin hub does not exist or is not operational',
      });
    }

    const charge = calculateCharge(weightKg, serviceType);
    const trackingId = generateTrackingId();

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity: destinationCity.trim(),
      weightKg,
      serviceType,
      charge,
      status: 'booked',
    });

    await parcel.populate('originHubId', 'name city');

    const customer = await Customer.findById(req.user.id).select('email').lean();
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer ? customer.email : 'unknown',
    });

    return res.status(201).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/parcels/my
 * Returns parcels belonging to the authenticated customer, newest first.
 */
router.get('/my', authGuard, async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/v1/parcels/:id/cancel
 * Cancels a booked parcel owned by the authenticated user.
 */
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own parcel',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only parcels in booked status can be cancelled',
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/v1/parcels/:id/status
 * Advances a parcel exactly one step forward along STATUS_FLOW (agent only).
 */
router.patch('/:id/status', authGuard, authorize('agent'), async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const parcel = await Parcel.findById(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    const currentIndex = STATUS_FLOW.indexOf(parcel.status);
    if (currentIndex === -1) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance status from '${parcel.status}'`,
      });
    }

    if (currentIndex === STATUS_FLOW.length - 1) {
      return res.status(400).json({
        success: false,
        message: 'Parcel has already reached delivered status',
      });
    }

    const nextIndex = STATUS_FLOW.indexOf(status);
    if (!status || nextIndex !== currentIndex + 1) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${parcel.status}' to '${status || ''}'. Expected '${STATUS_FLOW[currentIndex + 1]}'`,
      });
    }

    parcel.status = status;
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
