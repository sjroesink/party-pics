import { Router } from 'express';
import { getPrinterStatus, getJobStatus } from '../services/printer.js';

const router = Router();

/**
 * GET /api/printer/status
 * Get current printer status
 */
router.get('/status', async (req, res) => {
  try {
    const status = await getPrinterStatus();

    // Map printer state codes to readable status
    const stateMap = {
      3: 'idle',
      4: 'printing',
      5: 'stopped'
    };

    res.json({
      online: true,
      state: stateMap[status.state] || 'unknown',
      stateCode: status.state,
      stateReasons: status.stateReasons,
      acceptingJobs: status.acceptingJobs,
      queuedJobs: status.queuedJobs,
      uri: status.uri
    });
  } catch (error) {
    console.error('Printer status error:', error);
    res.json({
      online: false,
      error: error.message,
      hint: 'Check printer IP and ensure printer is on and connected to network'
    });
  }
});

/**
 * GET /api/printer/job/:jobId
 * Get specific job status
 */
router.get('/job/:jobId', async (req, res) => {
  try {
    const jobId = parseInt(req.params.jobId);
    const status = await getJobStatus(jobId);

    // Map job state codes
    const jobStateMap = {
      3: 'pending',
      4: 'pending-held',
      5: 'processing',
      6: 'processing-stopped',
      7: 'canceled',
      8: 'aborted',
      9: 'completed'
    };

    res.json({
      jobId,
      state: jobStateMap[status['job-state']] || 'unknown',
      stateCode: status['job-state'],
      reasons: status['job-state-reasons']
    });
  } catch (error) {
    console.error('Job status error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/printer/test
 * Print a test page
 */
router.post('/test', async (req, res) => {
  try {
    // Import dynamically to avoid circular dependency
    const { printImage } = await import('../services/printer.js');
    const sharp = (await import('sharp')).default;

    // Create a simple test image
    const testImage = await sharp({
      create: {
        width: 1181,
        height: 1772,
        channels: 3,
        background: { r: 255, g: 255, b: 255 }
      }
    })
      .composite([{
        input: Buffer.from(`
          <svg width="1181" height="1772">
            <rect width="100%" height="100%" fill="white"/>
            <rect x="50" y="50" width="1081" height="1672" fill="none" stroke="black" stroke-width="4"/>
            <text x="590" y="400" text-anchor="middle" font-family="Arial" font-size="72" fill="black">🎉 Party Pics 🎉</text>
            <text x="590" y="550" text-anchor="middle" font-family="Arial" font-size="36" fill="gray">Test Print</text>
            <text x="590" y="886" text-anchor="middle" font-family="Arial" font-size="200">📸</text>
            <text x="590" y="1200" text-anchor="middle" font-family="Arial" font-size="28" fill="gray">${new Date().toLocaleString('nl-NL')}</text>
            <text x="590" y="1500" text-anchor="middle" font-family="Arial" font-size="24" fill="gray">If you can read this, your printer is ready!</text>
          </svg>
        `),
        top: 0,
        left: 0
      }])
      .jpeg({ quality: 95 })
      .toBuffer();

    const result = await printImage(testImage, {
      jobName: 'party-pics-test'
    });

    res.json({
      success: true,
      message: 'Test page sent to printer',
      jobId: result.jobId
    });
  } catch (error) {
    console.error('Test print error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
