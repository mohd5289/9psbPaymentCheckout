import express from 'express';
import bodyParser from 'body-parser';
import cookieSession from 'cookie-session';
import authRoutes from './routes/auth';
import paymentsRoutes from './routes/payments';
import webhooksRoutes from './routes/webhooks';

const app = express();

app.use(cookieSession({
  name: 'session',
  keys: [process.env.SESSION_SECRET || 'fallback'],
  maxAge: 24 * 60 * 60 * 1000,
}));

app.use('/webhooks/9psb', express.raw({ type: '*/*' }));
app.use(bodyParser.json());

app.use('/auth', authRoutes);
app.use('/payments', paymentsRoutes);
app.use('/webhooks', webhooksRoutes);

app.use((err: any, req: any, res: any, next: any) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

export default app;
