require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const Ingredient = require('./models/Ingredient');

const app = express();

// Database connection will be initiated in the async bootloader below

// Init Middleware
app.use(cors());
app.use(express.json());

// Seed default ingredients if empty
const seedIngredients = async () => {
  const defaultIngredients = [
    // Bases (5 options) - Start with 22 stock to easily test low-stock warning threshold of 20
    { name: 'Thin Crust', type: 'base', stock: 22, price: 2.00, threshold: 20 },
    { name: 'Thick Crust', type: 'base', stock: 25, price: 2.50, threshold: 20 },
    { name: 'Gluten-Free Crust', type: 'base', stock: 21, price: 3.50, threshold: 20 },
    { name: 'Cheese Burst Crust', type: 'base', stock: 22, price: 4.00, threshold: 20 },
    { name: 'Flatbread Crust', type: 'base', stock: 30, price: 2.00, threshold: 20 },

    // Sauces (5 options)
    { name: 'Classic Marinara', type: 'sauce', stock: 50, price: 0.50, threshold: 10 },
    { name: 'Creamy Garlic Parmesan', type: 'sauce', stock: 50, price: 0.75, threshold: 10 },
    { name: 'Spicy Buffalo', type: 'sauce', stock: 45, price: 0.50, threshold: 10 },
    { name: 'Sweet BBQ', type: 'sauce', stock: 40, price: 0.50, threshold: 10 },
    { name: 'Basil Pesto', type: 'sauce', stock: 35, price: 1.00, threshold: 10 },

    // Cheeses
    { name: 'Mozzarella', type: 'cheese', stock: 80, price: 1.50, threshold: 15 },
    { name: 'Cheddar', type: 'cheese', stock: 60, price: 1.50, threshold: 15 },
    { name: 'Ricotta', type: 'cheese', stock: 40, price: 2.00, threshold: 15 },
    { name: 'Feta', type: 'cheese', stock: 30, price: 2.00, threshold: 10 },
    { name: 'Vegan Cheese', type: 'cheese', stock: 25, price: 2.50, threshold: 10 },

    // Veggies
    { name: 'Bell Peppers', type: 'veggie', stock: 100, price: 0.50, threshold: 15 },
    { name: 'Red Onions', type: 'veggie', stock: 100, price: 0.50, threshold: 15 },
    { name: 'Mushrooms', type: 'veggie', stock: 90, price: 0.75, threshold: 15 },
    { name: 'Black Olives', type: 'veggie', stock: 80, price: 0.75, threshold: 15 },
    { name: 'Jalapenos', type: 'veggie', stock: 80, price: 0.50, threshold: 15 },
    { name: 'Cherry Tomatoes', type: 'veggie', stock: 70, price: 0.75, threshold: 15 },
    { name: 'Fresh Spinach', type: 'veggie', stock: 50, price: 0.50, threshold: 10 },

    // Meats
    { name: 'Classic Pepperoni', type: 'meat', stock: 100, price: 1.50, threshold: 20 },
    { name: 'Italian Sausage', type: 'meat', stock: 80, price: 1.50, threshold: 15 },
    { name: 'Grilled Chicken', type: 'meat', stock: 75, price: 1.75, threshold: 15 },
    { name: 'Smoked Bacon', type: 'meat', stock: 60, price: 2.00, threshold: 15 },
    { name: 'Shredded Ham', type: 'meat', stock: 50, price: 1.50, threshold: 10 }
  ];

  if (global.useMockDB) {
    global.mockIngredients = defaultIngredients.map((x, i) => ({
      _id: `mock_ing_${i}`,
      name: x.name,
      type: x.type,
      stock: x.stock,
      price: x.price,
      threshold: x.threshold
    }));
    global.mockUsers = [];
    global.mockOrders = [];
    console.log('Seeded in-memory mock inventory successfully!');
    return;
  }

  try {
    const count = await Ingredient.countDocuments();
    if (count === 0) {
      console.log('Seeding default ingredients to inventory...');
      await Ingredient.insertMany(defaultIngredients);
      console.log('Seeded database inventory successfully!');
    }
  } catch (error) {
    console.error('Error seeding ingredients:', error.message);
  }
};


// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/orders', require('./routes/orders'));

// Dynamic available pizza varieties route
app.get('/api/pizzas', (req, res) => {
  const varieties = [
    {
      id: 'margherita',
      name: 'Classic Margherita',
      description: 'Simple and elegant. Classic marinara, fresh mozzarella, and aromatic basil on thin crust.',
      price: 9.99,
      image: 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=600&q=80',
      ingredients: { base: 'Thin Crust', sauce: 'Classic Marinara', cheese: 'Mozzarella', veggies: ['Fresh Spinach'] }
    },
    {
      id: 'pepperoni',
      name: 'Double Pepperoni Feast',
      description: 'Loaded with double portions of crispy pepperoni and mozzarella on cheese burst crust.',
      price: 13.99,
      image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80',
      ingredients: { base: 'Cheese Burst Crust', sauce: 'Classic Marinara', cheese: 'Mozzarella', meats: ['Classic Pepperoni'] }
    },
    {
      id: 'veggie_supreme',
      name: 'Garden Veggie Supreme',
      description: 'Loaded with color! Bell peppers, red onions, mushrooms, olives, and jalapenos.',
      price: 11.99,
      image: 'https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=600&q=80',
      ingredients: { base: 'Thin Crust', sauce: 'Classic Marinara', cheese: 'Mozzarella', veggies: ['Bell Peppers', 'Red Onions', 'Mushrooms', 'Black Olives', 'Jalapenos'] }
    },
    {
      id: 'barbecue_chicken',
      name: 'Smoky BBQ Chicken',
      description: 'Sweet BBQ sauce, tender grilled chicken, smoked bacon, red onions, and sharp cheddar.',
      price: 14.99,
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
      ingredients: { base: 'Thick Crust', sauce: 'Sweet BBQ', cheese: 'Cheddar', meats: ['Grilled Chicken', 'Smoked Bacon'], veggies: ['Red Onions'] }
    },
    {
      id: 'pesto_delight',
      name: 'Basil Pesto Delight',
      description: 'Rich basil pesto sauce, mozzarella, ricotta cheese, cherry tomatoes, and fresh spinach.',
      price: 12.99,
      image: 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=600&q=80',
      ingredients: { base: 'Flatbread Crust', sauce: 'Basil Pesto', cheese: 'Ricotta', veggies: ['Cherry Tomatoes', 'Fresh Spinach'] }
    }
  ];
  res.json(varieties);
});

// Async Bootloader Sequence
const startServer = async () => {
  await connectDB();
  await seedIngredients();

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
};

startServer();
