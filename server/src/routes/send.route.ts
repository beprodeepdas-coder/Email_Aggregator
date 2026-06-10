import { Router }         from 'express';
import { sendController } from '../controllers/send.controller';
import { upload }         from '../middlewares/upload.middleware';
import fs                 from 'fs';

// Make sure uploads/ folder exists
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

const router = Router();

router.post('/', upload.array('attachments', 10), sendController.send);

export default router;