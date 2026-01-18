import ipp from 'ipp';
import { PRINTER_IP } from '../config.js';

// Epson printers often require HTTPS (IPPS)
const USE_HTTPS = process.env.PRINTER_USE_HTTPS !== 'false';

/**
 * Get the IPP printer URI
 */
export function getPrinterUri() {
  const protocol = USE_HTTPS ? 'ipps' : 'ipp';
  return `${protocol}://${PRINTER_IP}:631/ipp/print`;
}

/**
 * Create printer instance with TLS options for self-signed certs
 */
function createPrinter() {
  const uri = getPrinterUri();
  // Accept self-signed certificates (common for printers)
  return ipp.Printer(uri, { rejectUnauthorized: false });
}

/**
 * Check printer status
 */
export async function getPrinterStatus() {
  return new Promise((resolve, reject) => {
    const printer = createPrinter();

    const msg = {
      'operation-attributes-tag': {
        'requesting-user-name': 'party-pics',
        'requested-attributes': [
          'printer-state',
          'printer-state-reasons',
          'printer-is-accepting-jobs',
          'queued-job-count'
        ]
      }
    };

    printer.execute('Get-Printer-Attributes', msg, (err, res) => {
      if (err) {
        reject(err);
        return;
      }

      const attrs = res['printer-attributes-tag'] || {};
      resolve({
        state: attrs['printer-state'],
        stateReasons: attrs['printer-state-reasons'],
        acceptingJobs: attrs['printer-is-accepting-jobs'],
        queuedJobs: attrs['queued-job-count'] || 0,
        uri: getPrinterUri()
      });
    });
  });
}

/**
 * Print an image buffer
 * @param {Buffer} imageBuffer - The image data (JPEG recommended)
 * @param {Object} options - Print options
 */
export async function printImage(imageBuffer, options = {}) {
  return new Promise((resolve, reject) => {
    const printer = createPrinter();

    const msg = {
      'operation-attributes-tag': {
        'requesting-user-name': 'party-pics',
        'job-name': options.jobName || `party-pic-${Date.now()}`,
        'document-format': 'image/jpeg'
      },
      'job-attributes-tag': {
        'copies': options.copies || 1,
        'print-quality': 'high',
        'media': options.media || 'iso_a6_105x148mm', // 10x15 cm standaard fotoformaat
        'orientation-requested': 'portrait',
        'print-color-mode': 'color'
      },
      data: imageBuffer
    };

    printer.execute('Print-Job', msg, (err, res) => {
      if (err) {
        reject(err);
        return;
      }

      resolve({
        jobId: res['job-attributes-tag']?.['job-id'],
        jobState: res['job-attributes-tag']?.['job-state'],
        message: 'Print job submitted successfully'
      });
    });
  });
}

/**
 * Print a PDF buffer
 * @param {Buffer} pdfBuffer - The PDF data
 * @param {Object} options - Print options
 */
export async function printPdf(pdfBuffer, options = {}) {
  return new Promise((resolve, reject) => {
    const printer = createPrinter();

    const msg = {
      'operation-attributes-tag': {
        'requesting-user-name': 'party-pics',
        'job-name': options.jobName || `party-pic-${Date.now()}`,
        'document-format': 'application/pdf'
      },
      'job-attributes-tag': {
        'copies': options.copies || 1,
        'print-quality': 'high',
        'media': options.media || 'iso_a6_105x148mm',
        'print-color-mode': 'color',
        'sides': 'one-sided'
      },
      data: pdfBuffer
    };

    printer.execute('Print-Job', msg, (err, res) => {
      if (err) {
        reject(err);
        return;
      }

      resolve({
        jobId: res['job-attributes-tag']?.['job-id'],
        jobState: res['job-attributes-tag']?.['job-state'],
        message: 'Print job submitted successfully'
      });
    });
  });
}

/**
 * Get job status
 */
export async function getJobStatus(jobId) {
  return new Promise((resolve, reject) => {
    const printer = createPrinter();

    const msg = {
      'operation-attributes-tag': {
        'requesting-user-name': 'party-pics',
        'job-id': jobId,
        'requested-attributes': [
          'job-state',
          'job-state-reasons'
        ]
      }
    };

    printer.execute('Get-Job-Attributes', msg, (err, res) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(res['job-attributes-tag']);
    });
  });
}
