const express = require('express');
const router = express.Router();
const Ingredient = require('../models/Ingredient');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

// @route   GET api/inventory
router.get('/', async (req, res) => {
  if (global.useMockDB) {
    return res.json(global.mockIngredients || []);
  }

  try {
    const ingredients = await Ingredient.find();
    res.json(ingredients);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/inventory
router.post('/', verifyAdmin, async (req, res) => {
  const { name, type, stock, price, threshold } = req.body;

  if (global.useMockDB) {
    const exists = global.mockIngredients.find(i => i.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      return res.status(400).json({ message: 'Ingredient already exists' });
    }

    const newItem = {
      _id: `mock_ing_${Date.now()}`,
      name,
      type,
      stock: Number(stock || 0),
      price: Number(price || 0.0),
      threshold: Number(threshold || 20)
    };

    global.mockIngredients.push(newItem);
    return res.status(201).json(newItem);
  }

  try {
    let ingredient = await Ingredient.findOne({ name });
    if (ingredient) {
      return res.status(400).json({ message: 'Ingredient already exists' });
    }

    ingredient = new Ingredient({
      name,
      type,
      stock,
      price,
      threshold
    });

    await ingredient.save();
    res.status(201).json(ingredient);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/inventory/:id
router.put('/:id', verifyAdmin, async (req, res) => {
  const { name, type, stock, price, threshold } = req.body;

  if (global.useMockDB) {
    const item = global.mockIngredients.find(i => i._id === req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Ingredient not found' });
    }

    if (name !== undefined) item.name = name;
    if (type !== undefined) item.type = type;
    if (stock !== undefined) item.stock = Number(stock);
    if (price !== undefined) item.price = Number(price);
    if (threshold !== undefined) item.threshold = Number(threshold);

    console.log(`[MOCK DB] Updated stock for ${item.name} to ${item.stock}`);
    return res.json(item);
  }

  try {
    let ingredient = await Ingredient.findById(req.params.id);
    if (!ingredient) {
      return res.status(404).json({ message: 'Ingredient not found' });
    }

    if (name !== undefined) ingredient.name = name;
    if (type !== undefined) ingredient.type = type;
    if (stock !== undefined) ingredient.stock = stock;
    if (price !== undefined) ingredient.price = price;
    if (threshold !== undefined) ingredient.threshold = threshold;

    await ingredient.save();
    res.json(ingredient);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   DELETE api/inventory/:id
router.delete('/:id', verifyAdmin, async (req, res) => {
  if (global.useMockDB) {
    const idx = global.mockIngredients.findIndex(i => i._id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ message: 'Ingredient not found' });
    }
    const removed = global.mockIngredients.splice(idx, 1);
    return res.json({ message: 'Ingredient removed', item: removed[0] });
  }

  try {
    const ingredient = await Ingredient.findById(req.params.id);
    if (!ingredient) {
      return res.status(404).json({ message: 'Ingredient not found' });
    }

    await ingredient.deleteOne();
    res.json({ message: 'Ingredient removed' });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
