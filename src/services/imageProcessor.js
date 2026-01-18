import sharp from 'sharp';
import PDFDocument from 'pdfkit';

// Print sizes in pixels at 300 DPI
const PRINT_SIZES = {
  '10x15': { width: 1181, height: 1772 },  // 10x15 cm (4x6 inch)
  '13x18': { width: 1535, height: 2126 },  // 13x18 cm (5x7 inch)
  'a6': { width: 1240, height: 1748 },     // A6
  'a5': { width: 1748, height: 2480 },     // A5
};

/**
 * Process image for printing
 * - Resize to fit print size
 * - Convert to JPEG
 * - Optimize for print quality
 */
export async function processForPrint(inputBuffer, options = {}) {
  const size = PRINT_SIZES[options.size || '10x15'];

  const image = sharp(inputBuffer);
  const metadata = await image.metadata();

  // Determine orientation
  const isLandscape = metadata.width > metadata.height;
  const targetWidth = isLandscape ? size.height : size.width;
  const targetHeight = isLandscape ? size.width : size.height;

  const processed = await image
    .rotate() // Auto-rotate based on EXIF
    .resize(targetWidth, targetHeight, {
      fit: 'cover',
      position: 'center'
    })
    .jpeg({
      quality: 95,
      chromaSubsampling: '4:4:4' // Better quality for prints
    })
    .toBuffer();

  return processed;
}

/**
 * Create a photo with party overlay/frame
 */
export async function addPartyOverlay(inputBuffer, options = {}) {
  const size = PRINT_SIZES[options.size || '10x15'];
  const image = sharp(inputBuffer);
  const metadata = await image.metadata();

  const isLandscape = metadata.width > metadata.height;
  const targetWidth = isLandscape ? size.height : size.width;
  const targetHeight = isLandscape ? size.width : size.height;

  // Create base image
  let processed = image
    .rotate()
    .resize(targetWidth, targetHeight, {
      fit: 'cover',
      position: 'center'
    });

  // Add text overlay if party name provided
  if (options.partyName || options.date) {
    const textHeight = 80;
    const svgText = `
      <svg width="${targetWidth}" height="${textHeight}">
        <rect width="100%" height="100%" fill="rgba(0,0,0,0.6)"/>
        <text
          x="50%"
          y="50%"
          text-anchor="middle"
          dominant-baseline="middle"
          font-family="Arial, sans-serif"
          font-size="32"
          fill="white"
          font-weight="bold"
        >
          ${options.partyName || ''} ${options.date ? `• ${options.date}` : ''}
        </text>
      </svg>
    `;

    processed = processed.composite([{
      input: Buffer.from(svgText),
      gravity: 'south'
    }]);
  }

  return processed
    .jpeg({
      quality: 95,
      chromaSubsampling: '4:4:4'
    })
    .toBuffer();
}

/**
 * Create a photo strip (multiple photos in one print)
 */
export async function createPhotoStrip(imageBuffers, options = {}) {
  const stripWidth = 600;  // ~5cm at 300dpi
  const photoHeight = 450; // Each photo height
  const padding = 20;
  const totalHeight = (photoHeight + padding) * imageBuffers.length + padding;

  // Process each image
  const processedImages = await Promise.all(
    imageBuffers.map(buffer =>
      sharp(buffer)
        .rotate()
        .resize(stripWidth - (padding * 2), photoHeight, {
          fit: 'cover',
          position: 'center'
        })
        .toBuffer()
    )
  );

  // Create composites array
  const composites = processedImages.map((buffer, index) => ({
    input: buffer,
    top: padding + (index * (photoHeight + padding)),
    left: padding
  }));

  // Add party branding at bottom if specified
  if (options.partyName) {
    const textSvg = `
      <svg width="${stripWidth}" height="60">
        <text
          x="50%"
          y="50%"
          text-anchor="middle"
          dominant-baseline="middle"
          font-family="Arial, sans-serif"
          font-size="24"
          fill="white"
          font-weight="bold"
        >
          ${options.partyName}
        </text>
      </svg>
    `;
    composites.push({
      input: Buffer.from(textSvg),
      top: totalHeight - 60,
      left: 0
    });
  }

  const strip = await sharp({
    create: {
      width: stripWidth,
      height: totalHeight + (options.partyName ? 60 : 0),
      channels: 3,
      background: { r: 20, g: 20, b: 20 }
    }
  })
    .composite(composites)
    .jpeg({ quality: 95 })
    .toBuffer();

  return strip;
}

/**
 * Generate thumbnail for preview
 */
export async function generateThumbnail(inputBuffer, maxSize = 400) {
  return sharp(inputBuffer)
    .rotate()
    .resize(maxSize, maxSize, {
      fit: 'inside',
      withoutEnlargement: true
    })
    .jpeg({ quality: 80 })
    .toBuffer();
}
