const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const expenseRoutes = require('./src/routes/expenses');
const ocrRoutes = require('./src/routes/ocr');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/expenses', expenseRoutes);
app.use('/api/ocr', ocrRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Expense Tracker API running',
    timestamp: new Date().toISOString()
  });
});

// 🚨 COMMENT OUT OR REMOVE THIS BLOCK - frontend is on Vercel
// Serve frontend in production
// if (process.env.NODE_ENV === 'production') {
//   app.use(express.static(path.join(__dirname, '../dist')));
//   
//   app.get('*', (req, res) => {
//     res.sendFile(path.join(__dirname, '../dist/index.html'));
//   });
// }

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔧 Health check: http://localhost:${PORT}/api/health`);
});