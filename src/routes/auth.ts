import express from 'express';
import crypto from 'crypto';
import axios from 'axios';
import qs from 'qs';
import { saveShop } from '../services/db';

const router = express.Router();
const API_KEY = process.env.SHOPIFY_API_KEY || '';
const API_SECRET = process.env.SHOPIFY_API_SECRET || '';
const SCOPES = process.env.SHOPIFY_SCOPES || 'read_orders,write_orders';
const APP_URL = process.env.APP_URL || 'http://localhost:3000';

function generateInstallUrl(shop: string) {
  const state = crypto.randomBytes(8).toString('hex');
  const redirect = `${APP_URL}/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${API_KEY}&scope=${encodeURIComponent(SCOPES)}&state=${state}&redirect_uri=${encodeURIComponent(redirect)}`;
  return { url, state };
}

router.get('/install', (req, res) => {
  const shop = req.query.shop as string;
  if (!shop) return res.status(400).send('missing shop');
  const { url, state } = generateInstallUrl(shop);
  (req.session as any).shopify_state = state;
  res.redirect(url);
});

router.get('/callback', async (req, res) => {
  try {
    const { shop, hmac, code, state } = req.query as any;
    if (!shop || !code || !hmac) return res.status(400).send('missing params');
    if (state !== (req.session as any).shopify_state) {
      return res.status(400).send('invalid_state');
    }
    const map: any = { ...req.query };
    delete map['signature']; delete map['hmac'];
    const message = Object.keys(map).sort().map(k => `${k}=${map[k]}`).join('&');
    const generated = crypto.createHmac('sha256', API_SECRET).update(message).digest('hex');
    if (generated !== hmac) {
      return res.status(400).send('hmac_verification_failed');
    }
    const tokenResp = await axios.post(`https://${shop}/admin/oauth/access_token`, {
      client_id: API_KEY,
      client_secret: API_SECRET,
      code
    });
    const accessToken = tokenResp.data.access_token;
    await saveShop({ shop, accessToken });
    res.send('App installed! You can close this window.');
  } catch (e) {
    console.error(e);
    res.status(500).send('oauth_failed');
  }
});

export default router;
