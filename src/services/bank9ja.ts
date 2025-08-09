import axios from 'axios';
import crypto from 'crypto';

const AUTH_URL = process.env.BANK9JA_AUTH_URL || 'https://bank9jacollectapi.9psb.com.ng/gateway-api/v1/authenticate';
const INITIATE_URL = process.env.BANK9JA_INITIATE_URL || 'https://bank9jacollectapi.9psb.com.ng/gateway-api/v1/initiate-payment';
const VERIFY_URL = process.env.BANK9JA_VERIFY_URL || 'https://bank9jacollectapi.9psb.com.ng/gateway-api/v1/verify-payment';
const PUBLIC = process.env.BANK9JA_PUBLIC_KEY || '';
const PRIVATE = process.env.BANK9JA_PRIVATE_KEY || '';
const WEBHOOK_SECRET = process.env.BANK9JA_WEBHOOK_SECRET || '';

// Simple in-memory token cache for the bearer token
let tokenCache: { accessToken: string, expiresAt: number } | null = null;

async function authenticateIfNeeded() {
  const now = Date.now() / 1000;
  if (tokenCache && tokenCache.expiresAt - 30 > now) {
    return tokenCache.accessToken;
  }
  const payload = { publicKey: PUBLIC, privateKey: PRIVATE };
  const res = await axios.post(AUTH_URL, payload, { headers: { 'Content-Type': 'application/json' } });
  const data = res.data && res.data.data ? res.data.data : null;
  if (!data || !data.accessToken) throw new Error('Failed to authenticate with 9PSB');
  tokenCache = { accessToken: data.accessToken, expiresAt: (Date.now()/1000) + (data.expiresIn || 300) };
  return tokenCache.accessToken;
}

// createCharge uses INITIATE_URL per docs and expects to receive data.link (payment URL)
export async function createCharge({ amount, email, metadata = {}, merchantReference, callbackUrl, description }: any) {
  const token = await authenticateIfNeeded();
  const payload: any = {
    amount,
    customer: {
      email,
      name: metadata && metadata.name ? metadata.name : ''
    },
    merchantReference: merchantReference || (metadata && metadata.merchantReference) || `mref-${Date.now()}`,
    callbackUrl: callbackUrl || (process.env.APP_URL ? (process.env.APP_URL + '/payments/callback') : undefined),
    description: description || (metadata && metadata.description) || 'Payment'
  };
  if (metadata) payload.metaData = metadata;
  const headers: any = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  if (process.env.BANK9JA_API_KEY) headers['x-api-key'] = process.env.BANK9JA_API_KEY;
  const res = await axios.post(INITIATE_URL, payload, { headers });
  return res.data;
}

export async function verifyCharge(merchantReference: string) {
  const token = await authenticateIfNeeded();
  const headers: any = { Authorization: `Bearer ${token}` };
  if (process.env.BANK9JA_API_KEY) headers['x-api-key'] = process.env.BANK9JA_API_KEY;
  const res = await axios.get(`${VERIFY_URL}?reference=${encodeURIComponent(merchantReference)}`, { headers });
  return res.data;
}

// Verify webhook hash per docs:
// hash = SHA512( webhookSecretKey + amount(2dp) + merchantReference + senderAccountNo + sessionId )
export function verifyWebhookHash(rawBody: string, headers: any) {
  const received = headers['hash'] || headers['Hash'] || headers['x-hash'];
  if (!received) return false;
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch (e) {
    return false;
  }
  const amount = Number(payload.amount).toFixed(2);
  const merchantReference = payload.merchantReference || '';
  const senderAccountNo = payload.senderAccountNo || payload.senderAccounNo || '';
  const sessionId = payload.sessionId || '';
  const raw = (WEBHOOK_SECRET || '') + amount + merchantReference + senderAccountNo + sessionId;
  const hash = crypto.createHash('sha512').update(raw).digest('hex').toUpperCase();
  return hash === String(received).toUpperCase();
}

export function parseRaw(raw: Buffer) {
  try {
    return JSON.parse(raw.toString());
  } catch (e) {
    return null;
  }
}
