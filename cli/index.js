#!/usr/bin/env node

const ImageScanner = require('../src/scanner');
const ImageConverter = require('../src/converter');
const path = require('path');

// Configuration
const config = {
  imagesDir: process.env.IMAGES_DIR || './images',
  outputDir: process.env.OUTPUT_DIR || './',
  dbPath: process.env.DB_PATH || './images.db',
  thumbnailConfigPath: process.env.THUMBNAIL_CONFIG || './config/thumbnail.json',

  // Performance settings
  batchSize: 5,
  concurrency: 3
};

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  console.log('Image Migration Tool');
  console.log('===================\n');

  try {
    switch (command) {
      case 'scan':
        await scanImages();
        break;

      case 'convert':
        await convertImages();
        break;

      case 'all':
        await scanImages();
        console.log('\n');
        await convertImages();
        break;

      default:
        showHelp();
        break;
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

async function scanImages() {
  console.log('Step 1: Scanning images directory');
  console.log(`Directory: ${path.resolve(config.imagesDir)}\n`);

  const scanner = new ImageScanner(
    config.imagesDir,
    config.dbPath,
    config.thumbnailConfigPath
  );

  try {
    await scanner.scanDirectory();
  } finally {
    scanner.close();
  }
}

async function convertImages() {
  console.log('Step 2: Converting images');
  console.log(`Output directory: ${path.resolve(config.outputDir)}\n`);

  const converter = new ImageConverter(
    config.outputDir,
    config.dbPath,
    config.thumbnailConfigPath,
    {
      batchSize: config.batchSize,
      concurrency: config.concurrency
    }
  );

  try {
    await converter.convertPendingImages();
  } finally {
    converter.close();
  }
}

function showHelp() {
  console.log('Usage: node index.js [command]');
  console.log('');
  console.log('Commands:');
  console.log('  scan      Scan images directory and populate database');
  console.log('  convert   Convert pending images to specified formats');
  console.log('  all       Run both scan and convert');
  console.log('');
  console.log('Environment Variables:');
  console.log('  IMAGES_DIR        Source images directory (default: ./images)');
  console.log('  OUTPUT_DIR        Output directory for converted images (default: ./)');
  console.log('  DB_PATH           SQLite database path (default: ./images.db)');
  console.log('  THUMBNAIL_CONFIG  Thumbnail configuration file (default: ./thumbnail.json)');
  console.log('');
  console.log('Configuration:');
  console.log('  Edit thumbnail.json to customize image dimensions, quality, and formats');
  console.log('');
  console.log('Examples:');
  console.log('  node index.js scan');
  console.log('  node index.js convert');
  console.log('  node index.js all');
  console.log('  IMAGES_DIR=/path/to/images node index.js all');
}

main();
