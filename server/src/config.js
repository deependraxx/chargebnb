import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const cleanEnv = (val) =>
  String(val || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();

export const config = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT) || 3001,
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => cleanEnv(s))
    .filter(Boolean),
  allowDemoReset: process.env.ALLOW_DEMO_RESET
    ? process.env.ALLOW_DEMO_RESET === 'true'
    : !isProd,
  trustProxy: process.env.TRUST_PROXY === 'true' || isProd,
  resendApiKey: cleanEnv(process.env.RESEND_API_KEY),
  emailFrom: cleanEnv(process.env.EMAIL_FROM) || 'ChargeBnB <onboarding@resend.dev>',
  razorpayKeyId: cleanEnv(process.env.RAZORPAY_KEY_ID),
  razorpayKeySecret: cleanEnv(process.env.RAZORPAY_KEY_SECRET),
  razorpayWebhookSecret: cleanEnv(process.env.RAZORPAY_WEBHOOK_SECRET),
  ocmApiKey: cleanEnv(process.env.OCM_API_KEY),
  get razorpayEnabled() {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
};
