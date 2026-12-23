import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { authenticate } from '../../middlewares/auth.js';
import {
  loginController,
  logoutController,
  meController,
  registerController,
} from './auth.controller.js';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Terlalu banyak percobaan masuk, silakan coba lagi nanti',
      },
    });
  },
});

export const authRouter = Router();

authRouter.post('/register', registerController);
authRouter.post('/login', loginLimiter, loginController);
authRouter.post('/logout', authenticate, logoutController);
authRouter.get('/me', authenticate, meController);
