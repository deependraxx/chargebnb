import crypto from 'node:crypto';
import { config } from './config.js';

function getAuthHeader() {
  const token = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  return `Basic ${token}`;
}

export async function createRazorpayOrder({ amountPaise, receipt, notes = {} }) {
  if (!config.razorpayEnabled) {
    throw new Error('Razorpay keys are not configured.');
  }

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(Number(amountPaise)),
      currency: 'INR',
      receipt: String(receipt).slice(0, 40),
      notes,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.description || `Razorpay order creation failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function fetchRazorpayOrder(orderId) {
  if (!config.razorpayEnabled) {
    throw new Error('Razorpay keys are not configured.');
  }
  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: getAuthHeader() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.description || `Could not fetch Razorpay order (${res.status})`);
  }
  return data;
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
    const body = amountPaise ? { amount: Math.round(Number(amountPaise)) } : {};
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: 'POST',
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          event: 'razorpay_refund_failed',
          paymentId,
          status: res.status,
          message: data?.error?.description || 'Refund failed',
        })
      );
      return { refunded: false, error: data?.error?.description || 'Refund failed' };
    }
    return { refunded: true, refundId: data.id };
  } catch (err) {
    return { refunded: false, error: err?.message };
  }
}
