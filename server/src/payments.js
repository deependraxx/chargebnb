import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { config } from './config.js';

let cachedClient = null;
let cachedKeyId = '';

function getRazorpayClient() {
  if (!config.razorpayEnabled) {
    throw new Error('Razorpay keys are not configured.');
  }
  if (!cachedClient || cachedKeyId !== config.razorpayKeyId) {
    cachedClient = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret,
    });
    cachedKeyId = config.razorpayKeyId;
  }
  return cachedClient;
}

export async function createRazorpayOrder({ amountPaise, receipt, notes = {} }) {
  const amount = Math.round(Number(amountPaise));
  if (!Number.isFinite(amount) || amount < 100) {
    throw new Error('Minimum payment amount is 100 paise (₹1).');
  }
  const client = getRazorpayClient();
  return client.orders.create({
    amount,
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes,
  });
}

export async function fetchRazorpayOrder(orderId) {
  const client = getRazorpayClient();
  return client.orders.fetch(String(orderId));
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  if (!config.razorpayKeySecret || !orderId || !paymentId || !signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', config.razorpayKeySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!config.razorpayWebhookSecret || !rawBody || !signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', config.razorpayWebhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function refundRazorpayPayment(paymentId, amountPaise = null) {
  if (!config.razorpayEnabled || !paymentId || !String(paymentId).startsWith('pay_')) {
    return { refunded: false, skipped: true };
  }
  try {
    const client = getRazorpayClient();
    const payload = amountPaise ? { amount: Math.round(Number(amountPaise)) } : {};
    const data = await client.payments.refund(String(paymentId), payload);
    return { refunded: true, refundId: data.id };
  } catch (err) {
    const message = err?.error?.description || err?.message || 'Refund failed';
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'razorpay_refund_failed',
        paymentId,
        message,
      })
    );
    return { refunded: false, error: message };
  }
}
