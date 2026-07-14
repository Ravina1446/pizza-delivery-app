const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pizza-delivery';
    const conn = await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000 // Fail fast if MongoDB isn't running
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    global.useMockDB = false;
  } catch (error) {
    console.warn('\n======================================================');
    console.warn('⚠️  WARNING: MongoDB connection failed!');
    console.warn('Reason:', error.message);
    console.warn('Running backend in MOCK DATABASE (In-Memory) mode.');
    console.warn('All registration, log ins, building pizzas, payment success,');
    console.warn('stock levels, and admin dashboards are FULLY FUNCTIONAL.');
    console.warn('Note: Data will reset when you restart the node server.');
    console.warn('======================================================\n');
    global.useMockDB = true;
  }
};

module.exports = connectDB;
