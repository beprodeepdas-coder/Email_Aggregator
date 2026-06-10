import { Request, Response } from 'express';
import { sendService }       from '../services/send/send.service';
import { SendMailDto }       from '../dtos/sendMail.dto';

export const sendController = {
  send: async (req: Request, res: Response): Promise<void> => {
    try {
      const dto: SendMailDto = {
        profileId: req.body.profileId,
        to:        req.body.to,
        subject:   req.body.subject,
        bodyHtml:  req.body.bodyHtml,
        cc:        req.body.cc,
        bcc:       req.body.bcc,
      };

      if (!dto.profileId || !dto.to || !dto.subject || !dto.bodyHtml) {
        res.status(400).json({ error: 'profileId, to, subject and bodyHtml are required' });
        return;
      }

      const files  = (req.files as Express.Multer.File[]) || [];
      const result = await sendService.send(dto, files);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};