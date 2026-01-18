import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { processForPrint, addPartyOverlay, generateThumbnail } from '../services/imageProcessor.js';
import { printImage } from '../services/printer.js';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB max
    files: 4
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images are allowed'));
    }
  }
});

// Store for print queue (in production use Redis)
const printQueue = new Map();

/**
 * POST /api/upload
 * Upload and print a single photo
 */
router.post('/', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No photo uploaded' });
    }

    const jobId = uuidv4();
    const options = {
      size: req.body.size || '10x15',
      partyName: req.body.partyName || process.env.PARTY_NAME,
      date: req.body.date || new Date().toLocaleDateString('nl-NL'),
      copies: parseInt(req.body.copies) || 1
    };

    // Process image
    let processedImage;
    if (options.partyName) {
      processedImage = await addPartyOverlay(req.file.buffer, options);
    } else {
      processedImage = await processForPrint(req.file.buffer, options);
    }

    // Generate thumbnail for response
    const thumbnail = await generateThumbnail(req.file.buffer);

    // Add to queue
    printQueue.set(jobId, {
      status: 'processing',
      timestamp: Date.now(),
      options
    });

    // Print asynchronously
    printImage(processedImage, {
      jobName: `party-pic-${jobId}`,
      copies: options.copies
    })
      .then(result => {
        printQueue.set(jobId, {
          status: 'printed',
          printerJobId: result.jobId,
          timestamp: Date.now()
        });
      })
      .catch(err => {
        console.error('Print error:', err);
        printQueue.set(jobId, {
          status: 'error',
          error: err.message,
          timestamp: Date.now()
        });
      });

    res.json({
      success: true,
      jobId,
      message: 'Photo uploaded and sent to printer!',
      thumbnail: `data:image/jpeg;base64,${thumbnail.toString('base64')}`
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/upload/preview
 * Get a preview of how the print will look
 */
router.post('/preview', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No photo uploaded' });
    }

    const options = {
      size: req.body.size || '10x15',
      partyName: req.body.partyName || process.env.PARTY_NAME,
      date: req.body.date || new Date().toLocaleDateString('nl-NL')
    };

    let processedImage;
    if (options.partyName) {
      processedImage = await addPartyOverlay(req.file.buffer, options);
    } else {
      processedImage = await processForPrint(req.file.buffer, options);
    }

    // Create preview (smaller for quick loading)
    const preview = await generateThumbnail(processedImage, 600);

    res.json({
      preview: `data:image/jpeg;base64,${preview.toString('base64')}`
    });

  } catch (error) {
    console.error('Preview error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/upload/status/:jobId
 * Check print job status
 */
router.get('/status/:jobId', (req, res) => {
  const job = printQueue.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }
  res.json(job);
});

export default router;
