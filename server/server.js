const express = require('express');
const cors = require('cors');
const path = require('path');
const ImageMigrationAPI = require('../src/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration
const config = {
  imagesDir: process.env.IMAGES_DIR || './images',
  outputDir: process.env.OUTPUT_DIR || './',
  dbPath: process.env.DB_PATH || './images.db',
  thumbnailConfigPath: process.env.THUMBNAIL_CONFIG || './config/thumbnail.json',
  batchSize: 5,
  concurrency: 3
};

const api = new ImageMigrationAPI(config);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// SSE clients storage
let sseClients = [];

// SSE endpoint for real-time updates
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Add client to the list
  const clientId = Date.now();
  const newClient = {
    id: clientId,
    res
  };

  sseClients.push(newClient);

  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Connected to server' })}\n\n`);

  // Remove client on disconnect
  req.on('close', () => {
    sseClients = sseClients.filter(client => client.id !== clientId);
  });
});

// Helper function to send events to all SSE clients
function sendEventToClients(data) {
  sseClients.forEach(client => {
    client.res.write(`data: ${JSON.stringify(data)}\n\n`);
  });
}

// API Routes

// Get statistics
app.get('/api/stats', (req, res) => {
  try {
    const stats = api.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get thumbnail configuration
app.get('/api/config', (req, res) => {
  try {
    const config = {
      thumbnails: api.getThumbnailConfig(),
      tasks: api.getAllTasks()
    };
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all images
app.get('/api/images', (req, res) => {
  try {
    const images = api.getAllImages();
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get folder images
app.get('/api/folder-images', async (req, res) => {
  try {
    const images = await api.getFolderImages();
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Scan directory
app.post('/api/scan', async (req, res) => {
  try {
    // Start scan asynchronously
    api.scanDirectory((event) => {
      sendEventToClients(event);
    }).catch(error => {
      sendEventToClients({
        type: 'error',
        message: `Scan failed: ${error.message}`
      });
    });

    res.json({ success: true, message: 'Scan started' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Convert images
app.post('/api/convert', async (req, res) => {
  try {
    // Start conversion asynchronously
    api.convertImages((event) => {
      sendEventToClients(event);
    }).catch(error => {
      sendEventToClients({
        type: 'error',
        message: `Conversion failed: ${error.message}`
      });
    });

    res.json({ success: true, message: 'Conversion started' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Truncate database
app.delete('/api/truncate', (req, res) => {
  try {
    const result = api.truncateDatabase();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete dimension folders
app.delete('/api/cleanup-folders', async (req, res) => {
  try {
    const result = await api.deleteDimensionFolders();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Image Migration Dashboard running at http://localhost:${PORT}`);
  console.log(`\nConfiguration:`);
  console.log(`- Images Directory: ${path.resolve(config.imagesDir)}`);
  console.log(`- Output Directory: ${path.resolve(config.outputDir)}`);
  console.log(`- Database: ${path.resolve(config.dbPath)}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  api.close();
  process.exit(0);
});
