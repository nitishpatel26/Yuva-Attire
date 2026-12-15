const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '', 'database.json');
const BACKUP_DIR = path.join(__dirname, '', 'backups');

// Ensure data & backup folders exist
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

class Database {
  constructor() {
    this.data = {
      users: [],
      products: [],
      orders: [],
      payments: [],
      vipMemberships: [],
      wishlists: {},
      reviews: [],
      coupons: []
    };
    this.init();
    this.scheduleDailyBackup();
  }

  init() {
    if (fs.existsSync(DB_PATH)) {
      try {
        const fileContent = fs.readFileSync(DB_PATH, 'utf-8');
        this.data = JSON.parse(fileContent);
      } catch (err) {
        console.error('Error loading database, initializing fresh:', err.message);
        this.save();
      }
    } else {
      this.save();
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_PATH, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save DB to file:', err.message);
    }
  }

  // Create daily dated snapshot: server/data/backups/database-YYYY-MM-DD.json
  createDailyBackup() {
    try {
      if (!fs.existsSync(BACKUP_DIR)) {
        fs.mkdirSync(BACKUP_DIR, { recursive: true });
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const backupPath = path.join(BACKUP_DIR, `database-${todayStr}.json`);

      fs.writeFileSync(backupPath, JSON.stringify(this.data, null, 2), 'utf-8');
      console.log(`[Database Backup] Daily snapshot saved: database-${todayStr}.json`);

      // Keep only last 30 daily backups to save disk space
      this.cleanupOldBackups(30);
    } catch (err) {
      console.error('[Database Backup] Error creating daily backup:', err.message);
    }
  }

  cleanupOldBackups(maxRetentionDays = 30) {
    try {
      if (!fs.existsSync(BACKUP_DIR)) return;
      const files = fs.readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith('database-') && f.endsWith('.json'))
        .sort();

      if (files.length > maxRetentionDays) {
        const filesToDelete = files.slice(0, files.length - maxRetentionDays);
        filesToDelete.forEach((f) => {
          try {
            fs.unlinkSync(path.join(BACKUP_DIR, f));
            console.log(`[Database Backup] Pruned old backup: ${f}`);
          } catch (_) {}
        });
      }
    } catch (e) {
      // ignore cleanup errors
    }
  }

  scheduleDailyBackup() {
    // Run backup snapshot on startup
    setTimeout(() => {
      this.createDailyBackup();
    }, 2000);

    // Schedule automated backup check every 12 hours
    setInterval(() => {
      this.createDailyBackup();
    }, 12 * 60 * 60 * 1000);
  }

  // Generic helpers
  get(key, defaultValue = null) {
    return this.data[key] !== undefined ? this.data[key] : defaultValue;
  }

  set(key, value) {
    this.data[key] = value;
    this.save();
    return value;
  }

  find(collection, predicate) {
    if (!this.data[collection]) return [];
    if (!predicate) return this.data[collection];
    return this.data[collection].filter(predicate);
  }

  findOne(collection, predicate) {
    if (!this.data[collection]) return null;
    return this.data[collection].find(predicate) || null;
  }

  findById(collection, id) {
    return this.findOne(collection, (item) => item.id === id);
  }

  insert(collection, item) {
    if (!this.data[collection]) {
      this.data[collection] = [];
    }
    const record = {
      ...item,
      createdAt: item.createdAt || new Date().toISOString()
    };
    this.data[collection].push(record);
    this.save();
    return record;
  }

  updateById(collection, id, updates) {
    if (!this.data[collection]) return null;
    const index = this.data[collection].findIndex((item) => item.id === id);
    if (index === -1) return null;

    this.data[collection][index] = {
      ...this.data[collection][index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.data[collection][index];
  }

  deleteById(collection, id) {
    if (!this.data[collection]) return false;
    const initialLen = this.data[collection].length;
    this.data[collection] = this.data[collection].filter((item) => item.id !== id);
    const deleted = this.data[collection].length < initialLen;
    if (deleted) this.save();
    return deleted;
  }
}

const db = new Database();

module.exports = db;