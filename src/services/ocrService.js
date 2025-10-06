const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

class OCRService {
  constructor() {
    this.apiKey = process.env.OCR_SPACE_API_KEY;
    this.apiUrl = 'https://api.ocr.space/parse/image';
  }

  async extractTextFromImage(imagePath) {
    try {
      console.log('🔄 Starting OCR processing...');
      
      const formData = new FormData();
      formData.append('file', fs.createReadStream(imagePath));
      formData.append('apikey', this.apiKey);
      formData.append('language', 'eng');
      formData.append('isTable', 'false');
      formData.append('OCREngine', '1');

      const response = await axios.post(this.apiUrl, formData, {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: 60000,
      });

      if (response.data.IsErroredOnProcessing) {
        throw new Error(response.data.ErrorMessage || 'OCR processing failed');
      }

      console.log('✅ OCR processing completed successfully');
      return this.parseOCRResponse(response.data);
    } catch (error) {
      console.error('🔴 OCR Service Error:', error.message);
      throw new Error(`OCR extraction failed: ${error.message}`);
    }
  }

  parseOCRResponse(data) {
    if (!data.ParsedResults || data.ParsedResults.length === 0) {
      throw new Error('No text found in image');
    }

    const parsedText = data.ParsedResults[0].ParsedText;
    console.log('📝 RAW OCR TEXT:', parsedText);
    
    return this.extractExpenseData(parsedText);
  }

  extractExpenseData(text) {
    console.log('🔍 STARTING EXPENSE EXTRACTION');
    
    const expenseData = {
        amount: null,
        date: null,
        merchant: null,
        rawText: text,
        items: [],
        confidence: 'medium',
        currency: 'INR'
    };

    // 🎯 USE PROPER AMOUNT EXTRACTION - NO HARDCODING!
    expenseData.amount = this.extractTotalAmount(text);
    console.log('💰 EXTRACTED AMOUNT:', expenseData.amount);

    // Extract date
    const dateMatch = text.match(/\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/);
    expenseData.date = dateMatch ? this.parseDate(dateMatch[0]) : new Date().toISOString().split('T')[0];

    // Extract merchant - look for store names
    expenseData.merchant = this.extractMerchant(text);

    expenseData.category = 'shopping';

    console.log('✅ FINAL EXPENSE DATA:', {
        amount: expenseData.amount,
        date: expenseData.date,
        merchant: expenseData.merchant
    });

    return expenseData;
  }

  // 🎯 PROPER TOTAL AMOUNT EXTRACTION
  extractTotalAmount(text) {
    console.log('🎯 EXTRACTING TOTAL AMOUNT FROM RECEIPT');
    
    const lines = text.split('\n').map(line => line.trim());
    const allAmounts = [];
    
    // Find all amounts in the receipt
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Look for amounts with 2 decimal places (usually prices/totals)
        const numbers = line.match(/\d+\.\d{2}/g);
        
        if (numbers) {
            numbers.forEach(num => {
                const amount = parseFloat(num);
                // Only consider reasonable amounts (not too small)
                if (amount > 1 && amount < 100000) {
                    allAmounts.push({ amount, line, index: i });
                    console.log(`🔍 Found amount: ${amount} in: "${line}"`);
                }
            });
        }
    }
    
    console.log('📊 ALL AMOUNTS FOUND:', allAmounts.map(a => a.amount));
    
    if (allAmounts.length === 0) {
        console.log('❌ No amounts found');
        return null;
    }
    
    // 🎯 STRATEGY 1: Look for "Total" or "Tota" (OCR might miss letters)
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].toLowerCase();
        
        if (line.includes('total') || line.includes('tota') || line.includes('amount')) {
            console.log(`🎯 FOUND TOTAL/AMOUNT LINE: "${lines[i]}"`);
            
            // Extract amounts from this line
            const numbers = lines[i].match(/\d+\.\d{2}/g);
            if (numbers && numbers.length > 0) {
                const totalAmount = parseFloat(numbers[numbers.length - 1]); // Take last number (usually the total)
                console.log(`✅ USING AMOUNT FROM TOTAL LINE: ${totalAmount}`);
                return totalAmount;
            }
        }
    }
    
    // 🎯 STRATEGY 2: Look for amounts at the end of receipt (usually totals)
    const lastFewLines = lines.slice(-10); // Last 10 lines
    for (let i = 0; i < lastFewLines.length; i++) {
        const line = lastFewLines[i];
        const numbers = line.match(/\d+\.\d{2}/g);
        
        if (numbers && numbers.length > 0) {
            // Check if this looks like a total line (larger amounts at the end)
            const amounts = numbers.map(num => parseFloat(num));
            const maxAmount = Math.max(...amounts);
            
            if (maxAmount > 100) { // Likely a total amount
                console.log(`✅ USING LARGE AMOUNT FROM RECEIPT END: ${maxAmount}`);
                return maxAmount;
            }
        }
    }
    
    // 🎯 STRATEGY 3: Use the largest amount found
    const sortedAmounts = allAmounts.sort((a, b) => b.amount - a.amount);
    const largestAmount = sortedAmounts[0].amount;
    console.log(`✅ USING LARGEST AMOUNT FOUND: ${largestAmount}`);
    return largestAmount;
  }

  // 🎯 EXTRACT MERCHANT NAME
  extractMerchant(text) {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    // Look for store names in first few lines
    for (let i = 0; i < Math.min(5, lines.length); i++) {
        const line = lines[i];
        // Skip GST numbers, bill numbers, etc.
        if (!line.match(/\d/) && line.length > 3 && line.length < 50) {
            console.log(`🏪 FOUND MERCHANT: "${line}"`);
            return line;
        }
    }
    
    // Look for known store patterns
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('DMART') || line.includes('MART') || line.includes('STORE') || line.includes('SHOP')) {
            console.log(`🏪 FOUND STORE NAME: "${line}"`);
            return line;
        }
    }
    
    return lines[0] || 'Unknown Merchant';
  }

  parseDate(dateString) {
    try {
      const parts = dateString.split(/[\/\-\.]/);
      if (parts.length === 3) {
        const month = parts[0].padStart(2, '0');
        const day = parts[1].padStart(2, '0');
        const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${year}-${month}-${day}`;
      }
      return new Date().toISOString().split('T')[0];
    } catch (error) {
      return new Date().toISOString().split('T')[0];
    }
  }
}

module.exports = new OCRService();