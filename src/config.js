const fs = require('fs');
const path = require('path');

class ThumbnailConfig {
  constructor(configPath = './thumbnail.json') {
    this.configPath = configPath;
    this.thumbnails = [];
    this.loadConfig();
  }

  loadConfig() {
    try {
      const configFile = fs.readFileSync(this.configPath, 'utf8');
      const config = JSON.parse(configFile);

      if (!Array.isArray(config)) {
        throw new Error('thumbnail.json must be an array');
      }

      this.thumbnails = config.map((thumb, index) => {
        this.validateThumbnail(thumb, index);
        return {
          quality: thumb.quality,
          width: thumb.width,
          height: thumb.height,
          formats: Array.isArray(thumb.format) ? thumb.format : [thumb.format]
        };
      });

      console.log(`Loaded ${this.thumbnails.length} thumbnail configurations`);
    } catch (error) {
      console.warn(`Warning: Could not load ${this.configPath}: ${error.message}`);
      console.log('Using default configuration');
      this.useDefaults();
    }
  }

  validateThumbnail(thumb, index) {
    if (typeof thumb.quality !== 'number' || thumb.quality < 1 || thumb.quality > 100) {
      throw new Error(`Invalid quality at index ${index}: must be between 1-100`);
    }

    if (typeof thumb.width !== 'number' || thumb.width < 1) {
      throw new Error(`Invalid width at index ${index}: must be positive number`);
    }

    if (typeof thumb.height !== 'number' || thumb.height < 1) {
      throw new Error(`Invalid height at index ${index}: must be positive number`);
    }

    if (!thumb.format || (Array.isArray(thumb.format) && thumb.format.length === 0)) {
      throw new Error(`Invalid format at index ${index}: must specify at least one format`);
    }
  }

  useDefaults() {
    this.thumbnails = [
      { quality: 75, width: 300, height: 225, formats: ['webp'] },
      { quality: 75, width: 600, height: 450, formats: ['webp'] },
      { quality: 75, width: 800, height: 600, formats: ['webp'] }
    ];
  }

  getThumbnails() {
    return this.thumbnails;
  }

  getAllDimensions() {
    return [...new Set(this.thumbnails.map(t => `${t.width}x${t.height}`))];
  }

  getAllTasks() {
    const tasks = [];
    this.thumbnails.forEach(thumb => {
      thumb.formats.forEach(format => {
        tasks.push({
          width: thumb.width,
          height: thumb.height,
          quality: thumb.quality,
          format: format,
          dimension: `${thumb.width}x${thumb.height}`
        });
      });
    });
    return tasks;
  }
}

module.exports = ThumbnailConfig;
