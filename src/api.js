const fs = require('fs').promises;
const path = require('path');
const ImageDatabase = require('./db');
const ImageScanner = require('./scanner');
const ImageConverter = require('./converter');
const ThumbnailConfig = require('./config');

class ImageMigrationAPI {
  constructor(config) {
    this.config = config;
    this.db = new ImageDatabase(config.dbPath);
    this.thumbnailConfig = new ThumbnailConfig(config.thumbnailConfigPath);
    this.isScanning = false;
    this.isConverting = false;
  }

  // Get statistics
  getStats() {
    return this.db.getStats();
  }

  // Get all images with their tasks
  getAllImages() {
    return this.db.getImagesWithTasks();
  }

  // Get thumbnail configurations
  getThumbnailConfig() {
    return this.thumbnailConfig.getThumbnails();
  }

  // Get all conversion tasks
  getAllTasks() {
    return this.thumbnailConfig.getAllTasks();
  }

  // Get images in source folder
  async getFolderImages() {
    try {
      const files = await this.getImageFiles(this.config.imagesDir);
      return files.map(f => ({
        filename: path.basename(f),
        path: f
      }));
    } catch (error) {
      console.error('Error reading folder:', error);
      return [];
    }
  }

  async getImageFiles(dir) {
    const files = [];
    const supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.tiff', '.bmp', 'avif'];

    const traverse = async (currentDir) => {
      try {
        const entries = await fs.readdir(currentDir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(currentDir, entry.name);

          if (entry.isDirectory()) {
            const dimensions = this.thumbnailConfig.getAllDimensions();
            if (!dimensions.includes(entry.name)) {
              await traverse(fullPath);
            }
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (supportedFormats.includes(ext)) {
              files.push(fullPath);
            }
          }
        }
      } catch (error) {
        console.error(`Error reading directory ${currentDir}:`, error);
      }
    };

    await traverse(dir);
    return files;
  }

  // Scan directory with progress callback
  async scanDirectory(progressCallback) {
    if (this.isScanning) {
      throw new Error('Scan already in progress');
    }

    this.isScanning = true;

    try {
      const scanner = new ImageScanner(
        this.config.imagesDir,
        this.config.dbPath,
        this.config.thumbnailConfigPath
      );

      progressCallback({ type: 'start', message: 'Starting scan...' });

      const files = await scanner.getImageFiles(this.config.imagesDir);
      progressCallback({
        type: 'info',
        message: `Found ${files.length} image files`
      });

      let processed = 0;
      for (const file of files) {
        try {
          await scanner.processImageFile(file);
          processed++;
          progressCallback({
            type: 'progress',
            current: processed,
            total: files.length,
            message: `Processed ${processed}/${files.length}`
          });
        } catch (error) {
          progressCallback({
            type: 'error',
            message: `Error processing ${path.basename(file)}: ${error.message}`
          });
        }
      }

      scanner.close();
      progressCallback({
        type: 'complete',
        message: `Scan complete! Processed ${processed} images`
      });

      return { success: true, processed };
    } finally {
      this.isScanning = false;
    }
  }

  // Convert images with progress callback
  async convertImages(progressCallback) {
    if (this.isConverting) {
      throw new Error('Conversion already in progress');
    }

    this.isConverting = true;

    try {
      const converter = new ImageConverter(
        this.config.outputDir,
        this.config.dbPath,
        this.config.thumbnailConfigPath,
        {
          batchSize: this.config.batchSize,
          concurrency: this.config.concurrency
        }
      );

      progressCallback({ type: 'start', message: 'Starting conversion...' });

      await converter.createOutputDirectories();

      const pendingTasks = this.db.getPendingTasks();

      progressCallback({
        type: 'info',
        message: `Found ${pendingTasks.length} pending conversion tasks`
      });

      if (pendingTasks.length === 0) {
        progressCallback({
          type: 'complete',
          message: 'No pending tasks to process'
        });
        return { success: true, processed: 0 };
      }

      let processed = 0;
      let errors = 0;

      for (let i = 0; i < pendingTasks.length; i++) {
        const task = pendingTasks[i];

        try {
          await converter.processTask(task);
          processed++;

          progressCallback({
            type: 'progress',
            current: i + 1,
            total: pendingTasks.length,
            totalProcessed: processed,
            message: `Processing: ${i + 1}/${pendingTasks.length} (${task.target_width}x${task.target_height} ${task.target_format})`
          });
        } catch (error) {
          errors++;
          progressCallback({
            type: 'error',
            message: `Error: ${task.filename} - ${error.message}`
          });
        }
      }

      converter.close();
      progressCallback({
        type: 'complete',
        message: `Conversion complete! Processed ${processed} tasks, ${errors} errors`
      });

      return { success: true, processed };
    } finally {
      this.isConverting = false;
    }
  }

  // Truncate database table
  truncateDatabase() {
    this.db.truncateAll();
    return { success: true, message: 'Database truncated successfully' };
  }

  // Delete dimension folders
  async deleteDimensionFolders() {
    const dimensions = this.thumbnailConfig.getAllDimensions();
    const results = [];

    for (const dim of dimensions) {
      const dirPath = path.join(this.config.outputDir, dim);

      try {
        await fs.rm(dirPath, { recursive: true, force: true });
        results.push({ dimension: dim, success: true });
      } catch (error) {
        results.push({
          dimension: dim,
          success: false,
          error: error.message
        });
      }
    }

    return { success: true, results };
  }

  close() {
    this.db.close();
  }
}

module.exports = ImageMigrationAPI;
