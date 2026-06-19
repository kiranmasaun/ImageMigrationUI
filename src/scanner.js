const fs = require('fs').promises;
const path = require('path');
const sharp = require('sharp');
const ImageDatabase = require('./db');
const ThumbnailConfig = require('./config');

class ImageScanner {
  constructor(imagesDir, dbPath, thumbnailConfigPath) {
    this.imagesDir = imagesDir;
    this.db = new ImageDatabase(dbPath);
    this.thumbnailConfig = new ThumbnailConfig(thumbnailConfigPath);
    this.supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.tiff', '.bmp', '.avif'];
  }

  async scanDirectory() {
    console.log(`Scanning directory: ${this.imagesDir}`);
    let scannedCount = 0;
    let errorCount = 0;

    try {
      const files = await this.getImageFiles(this.imagesDir);
      console.log(`Found ${files.length} image files`);

      for (const file of files) {
        try {
          await this.processImageFile(file);
          scannedCount++;
          if (scannedCount % 10 === 0) {
            console.log(`Processed ${scannedCount}/${files.length} images...`);
          }
        } catch (error) {
          errorCount++;
          console.error(`Error processing ${file}: ${error.message}`);
        }
      }

      console.log(`\nScan complete!`);
      console.log(`Successfully scanned: ${scannedCount} images`);
      console.log(`Errors: ${errorCount}`);

    } catch (error) {
      console.error(`Error scanning directory: ${error.message}`);
      throw error;
    }
  }

  async getImageFiles(dir) {
    const files = [];
    const supportedFormats = this.supportedFormats;

    const traverse = async (currentDir) => {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);

        if (entry.isDirectory()) {
          // Skip output directories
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
    };

    await traverse(dir);
    return files;
  }

  async processImageFile(filepath) {
    const stats = await fs.stat(filepath);
    const metadata = await sharp(filepath).metadata();

    const imageData = {
      filename: path.basename(filepath),
      filepath: filepath,
      size: stats.size,
      width: metadata.width,
      height: metadata.height,
      format: metadata.format
    };

    // Insert image into database
    const result = this.db.insertImage(imageData);
    const imageId = result.lastInsertRowid;

    // Create conversion tasks based on thumbnail config
    this.createConversionTasks(imageId);
  }

  createConversionTasks(imageId) {
    const tasks = this.thumbnailConfig.getAllTasks();

    tasks.forEach(task => {
      this.db.createConversionTask({
        image_id: imageId,
        target_width: task.width,
        target_height: task.height,
        target_format: task.format,
        quality: task.quality,
        status: 'pending'
      });
    });
  }

  close() {
    this.db.close();
  }
}

module.exports = ImageScanner;
