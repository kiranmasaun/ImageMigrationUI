const fs = require('fs').promises;
const path = require('path');
const sharp = require('sharp');
const ImageDatabase = require('./db');
const ThumbnailConfig = require('./config');

class ImageConverter {
  constructor(outputDir, dbPath, thumbnailConfigPath, config = {}) {
    this.outputDir = outputDir;
    this.db = new ImageDatabase(dbPath);
    this.thumbnailConfig = new ThumbnailConfig(thumbnailConfigPath);

    // Performance settings
    this.batchSize = config.batchSize || 5;
    this.concurrency = config.concurrency || 3;
  }

  async convertPendingImages() {
    console.log('Starting image conversion...');
    console.log(`Batch size: ${this.batchSize}, Concurrency: ${this.concurrency}`);

    // Create output directories based on thumbnail config
    await this.createOutputDirectories();

    let totalProcessed = 0;
    let totalErrors = 0;

    // Get all pending tasks
    const pendingTasks = this.db.getPendingTasks();
    console.log(`Found ${pendingTasks.length} pending conversion tasks`);

    if (pendingTasks.length === 0) {
      console.log('No pending tasks to process');
      return;
    }

    // Process in batches
    for (let i = 0; i < pendingTasks.length; i += this.batchSize) {
      const batch = pendingTasks.slice(i, i + this.batchSize);

      const promises = batch.map(task =>
        this.processTask(task)
          .then(() => {
            totalProcessed++;
          })
          .catch(error => {
            totalErrors++;
            console.error(`Error converting task ${task.id}: ${error.message}`);
          })
      );

      await Promise.allSettled(promises);

      console.log(`Progress: ${Math.min(i + this.batchSize, pendingTasks.length)}/${pendingTasks.length}`);
    }

    console.log(`\nConversion complete!`);
    console.log(`Successfully processed: ${totalProcessed} conversions`);
    console.log(`Errors: ${totalErrors}`);
  }

  async createOutputDirectories() {
    const dimensions = this.thumbnailConfig.getAllDimensions();

    for (const dimension of dimensions) {
      const dir = path.join(this.outputDir, dimension);
      await fs.mkdir(dir, { recursive: true });
    }
  }

  async processTask(task) {
    try {
      const baseName = path.parse(task.filename).name;
      const dimension = `${task.target_width}x${task.target_height}`;
      const outputFilename = `${baseName}_${dimension}.${task.target_format}`;
      const outputPath = path.join(this.outputDir, dimension, outputFilename);

      // Convert image
      await sharp(task.filepath)
        .resize(task.target_width, task.target_height, {
          fit: 'contain',
          position: 'center'
        })
        .toFormat(task.target_format, { quality: task.quality })
        .toFile(outputPath);

      // Update task status
      this.db.updateTaskStatus(task.id, 'completed', outputPath, null);

    } catch (error) {
      // Update task as failed with error message
      this.db.updateTaskStatus(task.id, 'failed', null, error.message);
      throw error;
    }
  }

  close() {
    this.db.close();
  }
}

module.exports = ImageConverter;
