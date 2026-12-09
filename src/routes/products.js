import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { param } from 'express-validator';
import { productController } from '../controllers/productController.js';
import { validateCreate, validateUpdate, validateFilters } from '../validators/productValidator.js';

const router = Router();

const writeLimiter = (req, res, next) => {
  if (process.env.NODE_ENV === 'test') {
    return next();
  }
  // Create rate limiter on first request in non-test environments
  if (!writeLimiter.limiter) {
    writeLimiter.limiter = rateLimit({
      windowMs: 60 * 1000,
      max: 30,
      message: { success: false, data: null, error: 'Too many requests, please try again later' },
      standardHeaders: true,
      legacyHeaders: false
    });
  }
  return writeLimiter.limiter(req, res, next);
};

router.get('/', validateFilters, productController.getAll);
router.get('/:id', [param('id').isUUID().withMessage('id must be a valid UUID')], productController.getById);
router.post('/', writeLimiter, validateCreate, productController.create);
router.patch('/:id', writeLimiter, validateUpdate, productController.update);
router.delete('/:id', writeLimiter, productController.delete);
router.delete('/:id/restore', writeLimiter, productController.restore);

export default router;