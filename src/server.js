import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { PRINTER_IP } from './config.js';
import uploadRouter from './routes/upload.js';
import printerRouter from './routes/printer.js';
import boothRouter from './routes/booth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static files for the guest upload website
app.use(express.static(join(__dirname, '../public')));

// Serve photo booth app
app.use('/booth', express.static(join(__dirname, '../booth')));

// API routes
app.use('/api/upload', uploadRouter);
app.use('/api/printer', printerRouter);
app.use('/api/booth', boothRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    printer: PRINTER_IP,
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🎉 Party Pics server running on http://localhost:${PORT}`);
  console.log(`📷 Photo booth: http://localhost:${PORT}/booth`);
  console.log(`🖨️  Printer IP: ${PRINTER_IP}`);
});
