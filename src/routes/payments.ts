import express from 'express';
import { createCharge } from '../services/bank9ja';
import { getShop } from '../services/db';

const router = express.Router();

// Create a payment session. Expected body: {shop, order_id, amount, email, metadata}
router.post('/session', async (req, res) => {
  try {
    const { shop, order_id, amount, email, metadata } = req.body;
    if (!shop || !order_id || !amount || !email) return res.status(400).json({ error: 'missing_fields' });
    const shopRec = await getShop(shop);
    if (!shopRec) return res.status(404).json({ error: 'shop_not_found' });
    const merchantReference = `mref_${shop}_${order_id}_${Date.now()}`.slice(0,25);
    const charge = await createCharge({ amount, email, metadata: { ...(metadata||{}), shop, order_id }, merchantReference, callbackUrl: process.env.APP_URL + '/payments/callback', description: 'Order payment' });
    res.json(charge);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'failed' });
  }
});

export default router;
