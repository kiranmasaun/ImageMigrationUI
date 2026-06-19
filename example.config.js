// Example configuration file
// Copy this to config.js and customize as needed

module.exports = {
  // Source directory containing images to process
  imagesDir: './images',

  // Output directory for converted images
  outputDir: './',

  // SQLite database path
  dbPath: './images.db',

  // Quality settings - can specify multiple qualities
  // Each quality will create a separate output file
  qualities: [75], // Example: [75, 85, 90] for multiple quality levels

  // Output formats - can specify multiple formats
  // Each format will create a separate output file
  formats: ['webp'], // Example: ['webp', 'jpeg', 'png'] for multiple formats

  // Batch processing settings
  batchSize: 5, // Number of images to process in each batch
  concurrency: 3, // Number of concurrent operations

  // Dimensions to process
  // You can add or modify dimensions as needed
  dimensions: [
    { width: 300, height: 225, name: '300x225' },
    { width: 600, height: 450, name: '600x450' },
    { width: 800, height: 600, name: '800x600' }
    // Add more dimensions if needed:
    // { width: 1200, height: 900, name: '1200x900' }
  ]
};
