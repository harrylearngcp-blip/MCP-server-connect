import { productModel } from '../models/product.js';

function createResponse(success, data = null, error = null) {
  return { success, data, error };
}

export const productController = {
  async getAll(req, res, next) {
    try {
      const filters = {
        category: req.query.category,
        status: req.query.status,
        minPrice: req.query.minPrice ? parseFloat(req.query.minPrice) : undefined,
        maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice) : undefined,
        inStock: req.query.inStock,
        search: req.query.search
      };

      const result = productModel.findAll(filters);
      if (result.success) {
        res.json(createResponse(true, result.data));
      } else {
        res.status(400).json(createResponse(false, null, result.error));
      }
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const { id } = req.params;
      const result = productModel.findById(id);
      if (result.success) {
        res.json(createResponse(true, result.data));
      } else {
        res.status(404).json(createResponse(false, null, result.error));
      }
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const result = productModel.create(req.body);
      if (result.success) {
        res.status(201).json(createResponse(true, result.data));
      } else {
        res.status(400).json(createResponse(false, null, result.error));
      }
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const { id } = req.params;
      const result = productModel.update(id, req.body);
      if (result.success) {
        res.json(createResponse(true, result.data));
      } else {
        const statusCode = result.error === 'Product not found' ? 404 : 400;
        res.status(statusCode).json(createResponse(false, null, result.error));
      }
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const { id } = req.params;
      const result = productModel.delete(id);
      if (result.success) {
        res.json(createResponse(true, result.data));
      } else {
        res.status(404).json(createResponse(false, null, result.error));
      }
    } catch (err) {
      next(err);
    }
  }
};