# Image Migration Tool

A Node.js tool for batch processing and converting images to multiple sizes and formats using Sharp.

## Features

- Scans image directories and tracks them in SQLite database
- Converts images to multiple dimensions (300x225, 600x450, 800x600)
- Outputs in WebP format with 75% quality by default
- Configurable quality and format arrays for flexibility
- Parallel processing with batching for improved performance
- Tracks conversion status per dimension
- **Web Dashboard** with real-time progress monitoring
- Easy-to-use interface for managing migrations

## Installation

```bash
npm install
```

## Usage

### Web Dashboard (Recommended)

Start the web server:
```bash
npm start
```

Then open http://localhost:3000 in your browser.

The dashboard provides:
- Real-time statistics (total, pending, completed, failed)
- View all images in database with status per dimension
- View images in source folder
- Scan directory button
- Convert images button with real-time progress
- Truncate database button
- Delete output folders button
- Live progress logs and updates

### Command Line Interface

#### Scan images directory
```bash
npm run scan
```

#### Convert pending images
```bash
npm run convert
```

#### Run both scan and convert
```bash
npm run migrate
```

## Configuration

You can configure the tool using environment variables:

- `IMAGES_DIR` - Source images directory (default: `./images`)
- `OUTPUT_DIR` - Output directory for converted images (default: `./`)
- `DB_PATH` - SQLite database path (default: `./images.db`)

### Example with custom directory

```bash
IMAGES_DIR=/path/to/images OUTPUT_DIR=/path/to/output node index.js all
```

## Customization

Edit the configuration in `index.js` to customize:

- **qualities**: Array of quality values (e.g., `[75, 85, 90]`)
- **formats**: Array of output formats (e.g., `['webp', 'jpeg']`)
- **batchSize**: Number of images to process per batch (default: 5)
- **concurrency**: Number of concurrent operations (default: 3)

## Output Format

Input: `image.png`

Output:
- `300x225/image_300x225.webp`
- `600x450/image_600x450.webp`
- `800x600/image_800x600.webp`

## Database Schema

The tool creates an SQLite database with the following structure:

- `images` table with columns:
  - Image metadata (filename, filepath, size, dimensions, format)
  - Status tracking per dimension (status_300x225, status_600x450, status_800x600)
  - Each status defaults to 'pending' and updates to 'completed' or 'failed'

## Supported Image Formats

- JPEG (.jpg, .jpeg)
- PNG (.png)
- GIF (.gif)
- WebP (.webp)
- TIFF (.tiff)
- BMP (.bmp)


Steps:
nvm use 20
npm install
npm run start / npm run dev
open localhost:3000
On UI Truncate Database -> Delete Output folders
Place all the images in images folder
Click on scan directory, it will show images count
After scan click on convert images, wait for images to convert
It will create 3 folders in the root directory, upload all the image and original in S3
if uploading 100 image -> original + conversion = 400 , check the count before upload