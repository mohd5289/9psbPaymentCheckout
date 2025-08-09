import axios from "axios";

// shopRec is { shop, accessToken }
export async function recordPaymentToShopify(
  shopRec: any,
  orderId: string,
  paymentData: any
) {
  const accessToken = shopRec.accessToken;
  const shop = shopRec.shop;
  try {
    const endpoint = `https://${shop}/admin/api/2025-01/orders/${orderId}/transactions.json`;
    const payload = {
      transaction: {
        kind: "capture",
        status: "success",
        amount: paymentData.amount
          ? Number(paymentData.amount).toFixed(2)
          : undefined,
        gateway: "9PSB",
        authorization:
          paymentData.psbReference ||
          paymentData.psbRef ||
          paymentData.reference ||
          paymentData.id,
      },
    };
    const res = await axios.post(endpoint, payload, {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
    });
    return res.data;
  } catch (e) {
    if (axios.isAxiosError(e)) {
      console.error(
        "failed to record payment to Shopify",
        e.response?.data || e.message
      );
    } else if (e instanceof Error) {
      console.error("failed to record payment to Shopify", e.message);
    } else {
      console.error("failed to record payment to Shopify", e);
    }
    throw e;
  }
}
