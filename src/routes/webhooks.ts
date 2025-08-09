import express from 'express';
import { verifyCharge, parseRaw, verifyWebhookHash } from '../services/bank9ja';
import { recordPaymentToShopify } from '../services/shopify';
import { getShop } from '../services/db';

const router = express.Router();

// 9PSB webhook (raw body)
router.post('/9psb', async (req, res) => {
  try {
    const raw = (req as any).body; // Buffer
    const rawStr = raw.toString();
    const ok = verifyWebhookHash(rawStr, req.headers);
    if (!ok) {
      console.warn('Invalid webhook hash');
      return res.status(401).send({ code: '03', message: 'invalid_hash' });
    }
    const payload = parseRaw(raw);
    console.log('9PSB webhook payload:', payload);
    if (!payload || !payload.merchantReference) return res.status(400).send({ code: '03', message: 'invalid_payload' });
    const verified = await verifyCharge(payload.merchantReference);
    const data = verified && verified.data ? verified.data : payload;
    const metadata = data.metaData || payload.metaData || {};
    const shop = metadata.shop;
    const order_id = metadata.order_id || metadata.orderId || metadata.orderIdStr;
    if (shop && order_id) {
      const shopRec = await getShop(shop);
      if (shopRec) {
        try {
          await recordPaymentToShopify(shopRec, order_id, data);
        } catch (e) {
          console.error('failed to record to shopify', e);
        }
      }
    }
    res.status(200).send({ code: '00', message: 'received' });
  } catch (e) {
    console.error('webhook processing failed', e);
    res.status(500).send({ code: '03', message: 'failed' });
  }
});

router.post('/shopify/app_uninstalled', (req, res) => {
  console.log('shopify app_uninstalled webhook received');
  res.status(200).send('ok');
});

export default router;
