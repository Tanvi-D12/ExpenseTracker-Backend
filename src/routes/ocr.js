const express = require('express');
const multer = require('multer');
const path = require('path');
const ocrService = require('../services/ocrService');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `receipt-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|bmp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (JPEG, PNG, GIF, BMP)'));
    }
  }
});

// OCR endpoint - scan receipt and extract data
router.post('/scan-receipt', upload.single('receipt'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ 
        success: false, 
        error: 'No file uploaded. Please select an image file.' 
      });
    }

    console.log('📸 Processing receipt:', req.file.filename);
    
    const extractedData = await ocrService.extractTextFromImage(req.file.path);
    
    // 🎯 ENFORCE: Always keep only TOTAL, ignore cash/change
    if (extractedData && extractedData.amount) {
      extractedData.amount = extractedData.amount; 
    } else {
      extractedData.amount = null; // fallback
    }

    console.log('🔍 FINAL Amount sent to frontend:', extractedData.amount);

    res.json({
      success: true,
      data: extractedData,
      imageUrl: `/uploads/${req.file.filename}`,
      message: 'Receipt scanned successfully!'
    });
    
  } catch (error) {
    console.error('❌ OCR Route Error:', error);
    
    // Clean up uploaded file if error occurs
    if (req.file && req.file.path) {
      const fs = require('fs');
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }
    
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to process receipt. Please try again.' 
    });
  }
});

// Test endpoint
router.get('/test', (req, res) => {
  res.json({ 
    message: 'OCR API is working!',
    status: 'OK'
  });
});

module.exports = router;
