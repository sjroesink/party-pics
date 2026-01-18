import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { processForPrint, addPartyOverlay, createPhotoStrip } from '../services/imageProcessor.js';
import { printImage } from '../services/printer.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 4
  }
});

/**
 * POST /api/booth/capture
 * Capture and immediately print from photo booth
 * Designed for one-tap printing
 */
router.post('/capture', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No photo captured' });
    }

    const jobId = uuidv4();
    const options = {
      size: req.body.size || '10x15',
      partyName: process.env.PARTY_NAME || req.body.partyName,
      date: new Date().toLocaleDateString('nl-NL'),
      copies: parseInt(req.body.copies) || 1
    };

    // Process with party overlay
    const processedImage = await addPartyOverlay(req.file.buffer, options);

    // Print immediately
    const result = await printImage(processedImage, {
      jobName: `booth-${jobId}`,
      copies: options.copies
    });

    res.json({
      success: true,
      jobId,
      printerJobId: result.jobId,
      message: 'Photo captured and printing!'
    });

  } catch (error) {
    console.error('Booth capture error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/booth/strip
 * Create and print a photo strip (multiple photos)
 */
router.post('/strip', upload.array('photos', 4), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No photos uploaded' });
    }

    const jobId = uuidv4();
    const options = {
      partyName: process.env.PARTY_NAME || req.body.partyName
    };

    // Create photo strip
    const imageBuffers = req.files.map(f => f.buffer);
    const strip = await createPhotoStrip(imageBuffers, options);

    // Print the strip
    const result = await printImage(strip, {
      jobName: `strip-${jobId}`,
      media: 'na_index-4x6_4x6in' // Photo paper size
    });

    res.json({
      success: true,
      jobId,
      printerJobId: result.jobId,
      photoCount: req.files.length,
      message: 'Photo strip printing!'
    });

  } catch (error) {
    console.error('Strip error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/booth/config
 * Get booth configuration
 */
router.get('/config', (req, res) => {
  res.json({
    partyName: process.env.PARTY_NAME || 'Party Pics',
    countdown: parseInt(process.env.BOOTH_COUNTDOWN) || 3,
    stripMode: process.env.BOOTH_STRIP_MODE === 'true',
    stripPhotos: parseInt(process.env.BOOTH_STRIP_PHOTOS) || 3,
    printSize: process.env.PRINT_SIZE || '10x15',
    autoprint: process.env.BOOTH_AUTOPRINT !== 'false'
  });
});

export default router;
