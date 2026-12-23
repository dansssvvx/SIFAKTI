import { parseId } from '../../lib/validation.js';
import { sendAttachmentFile } from './attachment.service.js';

export async function getAttachmentFileController(req, res) {
  const attachmentId = parseId(req.params.id);
  await sendAttachmentFile({ req, res, attachmentId });
}
