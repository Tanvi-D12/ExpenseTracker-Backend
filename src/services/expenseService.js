const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../../../database.sqlite');

class ExpenseService {
  constructor() {
    this.db = new sqlite3.Database(dbPath);
    this.initDatabase();
  }

  initDatabase() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount REAL NOT NULL,
        description TEXT,
        category TEXT,
        merchant TEXT,
        date TEXT NOT NULL,
        image_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) {
        console.error('Database initialization error:', err);
      } else {
        console.log('✅ Database initialized successfully');
      }
    });
  }

  getAllExpenses() {
    return new Promise((resolve, reject) => {
      this.db.all(
        "SELECT * FROM expenses ORDER BY date DESC, created_at DESC",
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  addExpense(expenseData) {
    return new Promise((resolve, reject) => {
      const { amount, description, category, merchant, date, image_url } = expenseData;
      
      this.db.run(
        `INSERT INTO expenses (amount, description, category, merchant, date, image_url) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [amount, description, category, merchant, date, image_url],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, ...expenseData });
        }
      );
    });
  }

  deleteExpense(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        "DELETE FROM expenses WHERE id = ?",
        [id],
        function(err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  getAnalytics() {
    return new Promise((resolve, reject) => {
      // Total spending
      this.db.get(
        "SELECT SUM(amount) as totalSpent, COUNT(*) as totalExpenses FROM expenses",
        (err, totalRow) => {
          if (err) return reject(err);

          // Spending by category
          this.db.all(
            `SELECT category, SUM(amount) as amount, COUNT(*) as count
             FROM expenses 
             GROUP BY category 
             ORDER BY amount DESC`,
            (err, categoryRows) => {
              if (err) return reject(err);

              // Monthly spending
              this.db.all(
                `SELECT strftime('%Y-%m', date) as month, SUM(amount) as amount 
                 FROM expenses 
                 GROUP BY month 
                 ORDER BY month DESC 
                 LIMIT 6`,
                (err, monthlyRows) => {
                  if (err) return reject(err);

                  // Recent expenses
                  this.db.all(
                    `SELECT * FROM expenses 
                     ORDER BY date DESC, created_at DESC 
                     LIMIT 5`,
                    (err, recentExpenses) => {
                      if (err) return reject(err);

                      resolve({
                        totalSpent: totalRow.totalSpent || 0,
                        totalExpenses: totalRow.totalExpenses || 0,
                        byCategory: categoryRows,
                        monthly: monthlyRows,
                        recentExpenses: recentExpenses
                      });
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  }
}

module.exports = new ExpenseService();