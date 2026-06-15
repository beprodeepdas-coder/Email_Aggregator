import express from 'express';
import {searchMessages} from '../controllers/search.controller';
import { authenticate } from '../middlewares/auth.middleware';


const router = express.Router();

router.get('/', authenticate, searchMessages);


export default router;