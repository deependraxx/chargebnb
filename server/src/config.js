import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

export const config = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT) || 3001,
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  allowDemoReset: process.env.ALLOW_DEMO_RESET
    ? process.env.ALLOW_DEMO_RESET === 'true'
    : !isProd,
  trustProxy: process.env.TRUST_PROXY === 'true' || isProd,
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'ChargeBnB <onboarding@resend.dev>',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  get razorpayEnabled() {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
};
