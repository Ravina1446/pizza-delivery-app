require('dotenv').config();
const mongoose = require('mongoose');
const Ingredient = require('./models/Ingredient');

const verifySeeding = async () => {
  console.log('Connecting to database...');
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pizza-delivery';
  
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Successfully connected to MongoDB!');

    const basesCount = await Ingredient.countDocuments({ type: 'base' });
    const saucesCount = await Ingredient.countDocuments({ type: 'sauce' });
    const cheesesCount = await Ingredient.countDocuments({ type: 'cheese' });
    const veggiesCount = await Ingredient.countDocuments({ type: 'veggie' });
    const meatsCount = await Ingredient.countDocuments({ type: 'meat' });

    console.log('\n--- Seeding Statistics ---');
    console.log(`Pizza Bases: ${basesCount} (Expected: 5)`);
    console.log(`Sauces:      ${saucesCount} (Expected: 5)`);
    console.log(`Cheeses:     ${cheesesCount} (Expected: 5)`);
    console.log(`Veggies:     ${veggiesCount}`);
    console.log(`Meats:       ${meatsCount}`);
    console.log('--------------------------\n');

    let errors = [];
    if (basesCount !== 5) errors.push(`Expected 5 bases, found ${basesCount}`);
    if (saucesCount !== 5) errors.push(`Expected 5 sauces, found ${saucesCount}`);
    if (cheesesCount !== 5) errors.push(`Expected 5 cheeses, found ${cheesesCount}`);

    if (errors.length > 0) {
      console.error('❌ Verification Failed:');
      errors.forEach(err => console.error(` - ${err}`));
      process.exit(1);
    } else {
      console.log('✅ Seeding verification passed successfully!');
      process.exit(0);
    }
  } catch (error) {
    console.error('❌ Connection Failed:', error.message);
    console.log('\nPlease make sure your MongoDB server is running locally on mongodb://127.0.0.1:27017/');
    process.exit(1);
  }
};

verifySeeding();
