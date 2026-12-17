import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from './src/lib/firebase-admin.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty bearer token' });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'ryvex-storefront' });
});

app.get('/api/razorpay/config', (_req: Request, res: Response) => {
  const keyId = process.env['RAZORPAY_KEY_ID']?.trim() || '';
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  const configured = Boolean(keyId && keySecret);
  res.json({
    configured,
    keyId: configured ? keyId : null,
  });
});

app.post('/api/razorpay/create-order', requireAuth, async (req: AuthRequest, res: Response) => {
  const keyId = process.env['RAZORPAY_KEY_ID']?.trim() || '';
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';

  if (!keyId || !keySecret) {
    res.status(503).json({
      error: 'RAZORPAY_NOT_CONFIGURED',
      message: 'Razorpay credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) must be configured in Secrets to process online payments.',
    });
    return;
  }

  const { amountInr, receipt } = req.body as { amountInr?: unknown; receipt?: unknown };
  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 5000000) {
    res.status(400).json({ error: 'Invalid order amount in INR' });
    return;
  }
  const safeReceipt = typeof receipt === 'string' && receipt.trim().length > 0
    ? receipt.trim().slice(0, 40)
    : `ryvex_${Date.now()}`;

  try {
    const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100),
        currency: 'INR',
        receipt: safeReceipt,
        notes: {
          uid: req.user!.uid,
          brand: 'RYVEX',
        },
      }),
    });

    const data = (await rzpResponse.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!rzpResponse.ok || !data.id) {
      res.status(rzpResponse.status || 502).json({
        error: 'RAZORPAY_ORDER_FAILED',
        message: data.error?.description || 'Failed to create Razorpay order.',
      });
      return;
    }

    res.json({
      orderId: data.id,
      amount: data.amount,
      currency: data.currency || 'INR',
      keyId,
    });
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    res.status(502).json({ error: 'Unable to reach Razorpay payment gateway.' });
  }
});

app.post('/api/razorpay/verify', requireAuth, (req: AuthRequest, res: Response) => {
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  if (!keySecret) {
    res.status(503).json({
      verified: false,
      error: 'RAZORPAY_NOT_CONFIGURED',
      message: 'Razorpay verification secret is not configured.',
    });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
    razorpay_order_id?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_signature?: unknown;
  };

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    res.status(400).json({ verified: false, error: 'Missing Razorpay payment signature fields' });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuffer = Buffer.from(razorpay_signature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
    res.status(400).json({ verified: false, error: 'Invalid payment signature' });
    return;
  }

  res.json({
    verified: true,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RYVEX server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
