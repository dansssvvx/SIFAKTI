import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { getAttachmentFileController } from './attachment.controller.js';

export const attachmentsRouter = Router();

attachmentsRouter.use(authenticate);
attachmentsRouter.get('/:id/file', getAttachmentFileController);
