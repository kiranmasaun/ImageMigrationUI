const Database = require('better-sqlite3');
const path = require('path');

class ImageDatabase {
  constructor(dbPath = './images.db') {
    this.db = new Database(dbPath);
    this.initializeSchema();
  }

  initializeSchema() {
    // Create images table (simplified - no status columns)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        filepath TEXT NOT NULL UNIQUE,
        size INTEGER,
        width INTEGER,
        height INTEGER,
        format TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create conversion_tasks table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversion_tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        image_id INTEGER NOT NULL,
        target_width INTEGER NOT NULL,
        target_height INTEGER NOT NULL,
        target_format TEXT NOT NULL,
        quality INTEGER NOT NULL,
        status TEXT DEFAULT 'pending',
        output_path TEXT,
        error_message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME,
        FOREIGN KEY (image_id) REFERENCES images(id) ON DELETE CASCADE,
        UNIQUE(image_id, target_width, target_height, target_format)
      )
    `);

    // Create indexes for faster queries
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_conversion_status ON conversion_tasks(status);
      CREATE INDEX IF NOT EXISTS idx_conversion_image ON conversion_tasks(image_id);
    `);
  }

  // Image operations
  insertImage(imageData) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO images (filename, filepath, size, width, height, format)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    return stmt.run(
      imageData.filename,
      imageData.filepath,
      imageData.size,
      imageData.width,
      imageData.height,
      imageData.format
    );
  }

  getImageById(id) {
    const stmt = this.db.prepare('SELECT * FROM images WHERE id = ?');
    return stmt.get(id);
  }

  getAllImages() {
    return this.db.prepare('SELECT * FROM images ORDER BY created_at DESC').all();
  }

  deleteImage(id) {
    // Tasks will be deleted automatically due to CASCADE
    const stmt = this.db.prepare('DELETE FROM images WHERE id = ?');
    return stmt.run(id);
  }

  // Conversion task operations
  createConversionTask(taskData) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO conversion_tasks
      (image_id, target_width, target_height, target_format, quality, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    return stmt.run(
      taskData.image_id,
      taskData.target_width,
      taskData.target_height,
      taskData.target_format,
      taskData.quality,
      taskData.status || 'pending'
    );
  }

  getPendingTasks() {
    const stmt = this.db.prepare(`
      SELECT t.*, i.filename, i.filepath, i.width as source_width, i.height as source_height
      FROM conversion_tasks t
      JOIN images i ON t.image_id = i.id
      WHERE t.status = 'pending'
      ORDER BY t.created_at ASC
    `);
    return stmt.all();
  }

  getTasksByImageId(imageId) {
    const stmt = this.db.prepare(`
      SELECT * FROM conversion_tasks
      WHERE image_id = ?
      ORDER BY target_width, target_height, target_format
    `);
    return stmt.all(imageId);
  }

  updateTaskStatus(taskId, status, outputPath = null, errorMessage = null) {
    const stmt = this.db.prepare(`
      UPDATE conversion_tasks
      SET status = ?,
          output_path = ?,
          error_message = ?,
          completed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    return stmt.run(status, outputPath, errorMessage, taskId);
  }

  // Statistics
  getStats() {
    const imageCount = this.db.prepare('SELECT COUNT(*) as count FROM images').get().count;

    const taskStats = this.db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
      FROM conversion_tasks
    `).get();

    return {
      totalImages: imageCount,
      totalTasks: taskStats.total,
      pending: taskStats.pending,
      completed: taskStats.completed,
      failed: taskStats.failed
    };
  }

  // Get images with their conversion tasks
  getImagesWithTasks() {
    const images = this.getAllImages();

    return images.map(image => {
      const tasks = this.getTasksByImageId(image.id);
      return {
        ...image,
        tasks: tasks
      };
    });
  }

  // Cleanup operations
  truncateAll() {
    this.db.exec('DELETE FROM conversion_tasks');
    this.db.exec('DELETE FROM images');
  }

  close() {
    this.db.close();
  }
}

module.exports = ImageDatabase;
