require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Hub = require('./models/Hub');
const Customer = require('./models/Customer');
const Parcel = require('./models/Parcel');

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    await Hub.deleteMany({});
    await Customer.deleteMany({});
    await Parcel.deleteMany({});

    const hubs = await Hub.insertMany([
      {
        name: 'Ahmedabad Central Hub',
        city: 'Ahmedabad',
        pincode: '380001',
        isOperational: true,
      },
      {
        name: 'Vadodara Express Hub',
        city: 'Vadodara',
        pincode: '390001',
        isOperational: true,
      },
      {
        name: 'Surat Ring Road Hub',
        city: 'Surat',
        pincode: '395002',
        isOperational: true,
      },
      {
        name: 'Rajkot Maintenance Hub',
        city: 'Rajkot',
        pincode: '360001',
        isOperational: false,
      },
    ]);

    const hashedCustomerPassword = await bcrypt.hash('Customer@123', 10);
    const hashedAgentPassword = await bcrypt.hash('Agent@123', 10);

    const customer = await Customer.create({
      name: 'Aarav Patel',
      email: 'aarav@swiftparcel.in',
      password: hashedCustomerPassword,
      phone: '9876543210',
      role: 'customer',
    });

    const agent = await Customer.create({
      name: 'Rohan Mehta',
      email: 'agent@swiftparcel.in',
      password: hashedAgentPassword,
      phone: '9876501234',
      role: 'agent',
    });

    const parcels = await Parcel.insertMany([
      {
        trackingId: 'SP202612080001',
        customerId: customer._id,
        originHubId: hubs[0]._id,
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'express',
        charge: 135,
        status: 'booked',
      },
      {
        trackingId: 'SP202612080002',
        customerId: customer._id,
        originHubId: hubs[1]._id,
        destinationCity: 'Pune',
        weightKg: 5,
        serviceType: 'standard',
        charge: 150,
        status: 'in-transit',
      },
      {
        trackingId: 'SP202612080003',
        customerId: customer._id,
        originHubId: hubs[2]._id,
        destinationCity: 'Bengaluru',
        weightKg: 3.5,
        serviceType: 'express',
        charge: 180,
        status: 'out-for-delivery',
      },
      {
        trackingId: 'SP202612080004',
        customerId: customer._id,
        originHubId: hubs[0]._id,
        destinationCity: 'Delhi',
        weightKg: 1.5,
        serviceType: 'standard',
        charge: 80,
        status: 'delivered',
      },
      {
        trackingId: 'SP202612080005',
        customerId: customer._id,
        originHubId: hubs[1]._id,
        destinationCity: 'Jaipur',
        weightKg: 4,
        serviceType: 'standard',
        charge: 130,
        status: 'cancelled',
      },
    ]);

    console.log(`Seeded ${hubs.length} hubs, 2 users (customer & agent), and ${parcels.length} parcels.`);
    console.log('Customer login: aarav@swiftparcel.in / Customer@123');
    console.log('Agent login:    agent@swiftparcel.in / Agent@123');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
}

seedDatabase();
