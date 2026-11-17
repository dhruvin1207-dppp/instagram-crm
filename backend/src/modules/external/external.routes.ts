import { Router } from 'express';
import cors from 'cors';
import { externalController } from './external.controller.js';
import { verifyApiKey } from '../../middleware/apiKeyAuth.js';

const router = Router();

// Allow external web apps and third-party webhooks to access these endpoints
router.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-api-key', 'X-Api-Key', 'X-API-KEY', 'Authorization'],
  })
);

// Require 64-hex API key for all external routes
router.use(verifyApiKey);

// POST customer details: userName, userId, phoneNumber
router.post('/customers', externalController.postCustomer);
router.post('/contacts', externalController.postCustomer);
router.post('/', externalController.postCustomer);

// GET customer details: with optional userId
router.get('/customers/:userId', externalController.getCustomer);
router.get('/contacts/:userId', externalController.getCustomer);
router.get('/customers', externalController.getCustomer);
router.get('/contacts', externalController.getCustomer);
router.get('/:userId', externalController.getCustomer);
router.get('/', externalController.getCustomer);

export default router;

