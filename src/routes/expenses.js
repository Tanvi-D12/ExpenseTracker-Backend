const express = require('express');
const router = express.Router();
const expenseService = require('../services/expenseService');

// Get all expenses
router.get('/', async (req, res) => {
  try {
    const expenses = await expenseService.getAllExpenses();
    
    // 🎯 ADD DEBUG: Check what's coming from database
    console.log('🔍 DEBUG - Expenses from database:', expenses.map(exp => ({
      id: exp.id,
      amount: exp.amount,
      merchant: exp.merchant
    })));
    
    res.json({
      success: true,
      data: expenses,
      count: expenses.length
    });
  } catch (error) {
    console.error('Error getting expenses:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch expenses' 
    });
  }
});

// Add new expense
router.post('/', async (req, res) => {
  try {
    const { amount, description, category, merchant, date, image_url } = req.body;

    // 🎯 ADD DEBUG LOGS
    console.log('🔍 DEBUG - Request body amount:', amount);
    console.log('🔍 DEBUG - Type of amount:', typeof amount);
    console.log('🔍 DEBUG - Full request body:', req.body);

    // Validation
    if (!amount || !merchant || !date) {
      return res.status(400).json({
        success: false,
        error: 'Amount, merchant, and date are required fields'
      });
    }

    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Amount must be a positive number'
      });
    }

    const expenseData = {
      amount: parseFloat(amount),
      description: description || `Expense at ${merchant}`,
      category: category || 'other',
      merchant: merchant,
      date: date,
      image_url: image_url || null
    };

    console.log('🔍 DEBUG - expenseData before saving:', expenseData);

    const expense = await expenseService.addExpense(expenseData);
    
    console.log('🔍 DEBUG - expense after saving:', expense);
    
    res.json({
      success: true,
      data: expense,
      message: 'Expense added successfully!'
    });
  } catch (error) {
    console.error('Error adding expense:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to add expense' 
    });
  }
});

// Delete expense
router.delete('/:id', async (req, res) => {
  try {
    const expenseId = req.params.id;
    
    if (!expenseId || isNaN(expenseId)) {
      return res.status(400).json({
        success: false,
        error: 'Valid expense ID is required'
      });
    }

    await expenseService.deleteExpense(expenseId);
    
    res.json({ 
      success: true, 
      message: 'Expense deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete expense' 
    });
  }
});

// Get spending analytics
router.get('/analytics', async (req, res) => {
  try {
    const analytics = await expenseService.getAnalytics();
    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    console.error('Error getting analytics:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch analytics' 
    });
  }
});

// Get expense by ID
router.get('/:id', async (req, res) => {
  try {
    const expenseId = req.params.id;
    const expenses = await expenseService.getAllExpenses();
    const expense = expenses.find(exp => exp.id === parseInt(expenseId));
    
    if (!expense) {
      return res.status(404).json({
        success: false,
        error: 'Expense not found'
      });
    }

    res.json({
      success: true,
      data: expense
    });
  } catch (error) {
    console.error('Error getting expense:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch expense' 
    });
  }
});

module.exports = router;