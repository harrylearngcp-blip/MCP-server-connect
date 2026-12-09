import { productModel } from '../models/product.js';
import { catchAsync } from '../middleware/catchAsync.js';

/**
 * Creates a standardized response envelope.
 * @param {boolean} success
 * @param {*} [data=null]
 * @param {string} [error=null]
 * @returns {{success: boolean, data: *, error: string|null}}
 */
function createResponse(success, data = null, error = null) {
  return { success, data, error };
}

/**
 * GET /products - List all non-archived products with optional filters.
 * @param {import("express").Request} req - Query params: category, status, minPrice, maxPrice, inStock, search
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 200 - Success with filtered products array
 * @status 400 - Invalid filter values (handled by validator middleware)
 * @status 500 - Internal server error (caught by catchAsync)
 */
const getAll = async (req, res, next) => {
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
};

/**
 * GET /products/:id - Get a single product by UUID.
 * @param {import("express").Request} req - Params: id (UUID)
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 200 - Success with product (archivedAt stripped)
 * @status 404 - Product not found or soft-archived
 * @status 500 - Internal server error (caught by catchAsync)
 */
const getById = async (req, res, next) => {
  const { id } = req.params;
  const result = productModel.findById(id);
  if (result.success) {
    res.json(createResponse(true, result.data));
  } else {
    res.status(404).json(createResponse(false, null, result.error));
  }
};

/**
 * POST /products - Create a new product.
 * @param {import("express").Request} req - Body: name, sku, price, description?, category?, stock?, status?
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 201 - Created with new product (id, createdAt, archivedAt stripped)
 * @status 400 - Validation failed or duplicate SKU (generic 'Invalid product data')
 * @status 500 - Internal server error (caught by catchAsync)
 */
const create = async (req, res, next) => {
  const result = productModel.create(req.body);
  if (result.success) {
    res.status(201).json(createResponse(true, result.data));
  } else {
    res.status(400).json(createResponse(false, null, result.error));
  }
};

/**
 * PATCH /products/:id - Partially update a product.
 * @param {import("express").Request} req - Params: id (UUID); Body: any allowed field (at least one required)
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 200 - Success with updated product (archivedAt stripped)
 * @status 400 - Validation failed, empty body, or duplicate SKU
 * @status 404 - Product not found or soft-archived
 * @status 500 - Internal server error (caught by catchAsync)
 */
const update = async (req, res, next) => {
  const { id } = req.params;
  const result = productModel.update(id, req.body);
  if (result.success) {
    res.json(createResponse(true, result.data));
  } else {
    const statusCode = result.error === 'Product not found' ? 404 : 400;
    res.status(statusCode).json(createResponse(false, null, result.error));
  }
};

/**
 * DELETE /products/:id - Soft-archive a product.
 * @param {import("express").Request} req - Params: id (UUID)
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 200 - Success with archive message
 * @status 404 - Product not found or already archived
 * @status 500 - Internal server error (caught by catchAsync)
 */
const deleteProduct = async (req, res, next) => {
  const { id } = req.params;
  const result = productModel.delete(id);
  if (result.success) {
    res.json(createResponse(true, result.data));
  } else {
    res.status(404).json(createResponse(false, null, result.error));
  }
};

/**
 * DELETE /products/:id/restore - Restore a soft-archived product.
 * @param {import("express").Request} req - Params: id (UUID)
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 * @status 200 - Success with restored product (archivedAt stripped)
 * @status 400 - Product exists but is not archived
 * @status 404 - Product not found
 * @status 500 - Internal server error (caught by catchAsync)
 */
const restore = async (req, res, next) => {
  const { id } = req.params;
  const result = productModel.restore(id);
  if (result.success) {
    res.json(createResponse(true, result.data));
  } else {
    const statusCode = result.error === 'Product not found' ? 404 : 400;
    res.status(statusCode).json(createResponse(false, null, result.error));
  }
};

export const productController = {
  getAll: catchAsync(getAll),
  getById: catchAsync(getById),
  create: catchAsync(create),
  update: catchAsync(update),
  delete: catchAsync(deleteProduct),
  restore: catchAsync(restore)
};