import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const productsById = new Map();
const productsBySku = new Map();

function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || data.sku.trim() === '') {
      errors.push('sku is required and must be a non-empty string');
    }
  } else {
    if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim() === '')) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined && (typeof data.sku !== 'string' || data.sku.trim() === '')) {
      errors.push('sku must be a non-empty string');
    }
  }

  if (data.description !== undefined && data.description !== null && typeof data.description !== 'string') {
    errors.push('description must be a string');
  }

  if (data.category !== undefined) {
    if (!VALID_CATEGORIES.includes(data.category)) {
      errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
  }

  if (data.price !== undefined) {
    if (typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price must be a positive number');
    } else if (!Number.isInteger(Math.round(data.price * 100))) {
      errors.push('price must have up to 2 decimal places');
    }
  }

  if (data.stock !== undefined) {
    if (!Number.isInteger(data.stock) || data.stock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }

  if (data.status !== undefined) {
    if (!VALID_STATUSES.includes(data.status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    }
  }

  return errors;
}

function createResponse(success, data = null, error = null) {
  return { success, data, error };
}

function isArchived(product) {
  return product.archivedAt !== null && product.archivedAt !== undefined;
}

function sanitizeProduct(product) {
  const { archivedAt, ...publicProduct } = product;
  return publicProduct;
}

function sanitizeProducts(products) {
  return products.map(sanitizeProduct);
}

function getActiveProducts() {
  const result = [];
  for (const product of productsById.values()) {
    if (!isArchived(product)) {
      result.push(product);
    }
  }
  return result;
}

export const productModel = {
  /**
   * Retrieves all non-archived products with optional filtering.
   * @param {Object} [filters={}] - Query filters for narrowing results
   * @param {string} [filters.category] - Filter by category (electronics, clothing, food, books, other)
   * @param {string} [filters.status] - Filter by status (active, inactive, discontinued)
   * @param {number} [filters.minPrice] - Minimum price (inclusive)
   * @param {number} [filters.maxPrice] - Maximum price (inclusive)
   * @param {string} [filters.inStock] - 'true' for stock > 0, 'false' for stock === 0
   * @param {string} [filters.search] - Case-insensitive substring match on name, SKU, or description
   * @returns {{success: true, data: Product[]} | {success: false, data: null, error: string}} Response envelope with filtered products (archivedAt stripped)
   * @throws Never throws; returns error envelope for invalid filter values
   * @note Only non-archived products are returned (soft-archive excludes from all finders)
   */
  findAll(filters = {}) {
    let result = getActiveProducts();

    if (filters.category) {
      result = result.filter(p => p.category === filters.category);
    }
    if (filters.status) {
      result = result.filter(p => p.status === filters.status);
    }
    if (filters.minPrice !== undefined) {
      result = result.filter(p => p.price >= filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      result = result.filter(p => p.price <= filters.maxPrice);
    }
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(searchLower) ||
        p.sku.toLowerCase().includes(searchLower) ||
        (p.description && p.description.toLowerCase().includes(searchLower))
      );
    }
    if (filters.inStock === 'true') {
      result = result.filter(p => p.stock > 0);
    } else if (filters.inStock === 'false') {
      result = result.filter(p => p.stock === 0);
    }

    return createResponse(true, sanitizeProducts(result));
  },

  /**
   * Retrieves a single non-archived product by UUID.
   * @param {string} id - Product UUID (v4)
   * @returns {{success: true, data: Product} | {success: false, data: null, error: 'Product not found'}} Response envelope with product (archivedAt stripped)
   * @throws Never throws; returns error envelope if not found or archived
   * @note Returns 404-equivalent error for both unknown IDs and soft-archived products (prevents SKU enumeration)
   */
  findById(id) {
    const product = productsById.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }
    return createResponse(true, sanitizeProduct(product));
  },

  /**
   * Retrieves a single non-archived product by SKU.
   * @param {string} sku - Product SKU (case-sensitive, trimmed)
   * @returns {{success: true, data: Product} | {success: false, data: null, error: 'Product not found'}} Response envelope with product (archivedAt stripped)
   * @throws Never throws; returns error envelope if not found or archived
   * @note Returns generic 'Product not found' error for both unknown SKUs and soft-archived products (prevents SKU enumeration)
   */
  findBySku(sku) {
    const product = productsBySku.get(sku);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }
    return createResponse(true, sanitizeProduct(product));
  },

  /**
   * Creates a new product with auto-generated UUID and timestamps.
   * @param {Object} data - Product creation data
   * @param {string} data.name - Product name (required, non-empty, trimmed)
   * @param {string} data.sku - Stock Keeping Unit (required, non-empty, trimmed, unique)
   * @param {string} [data.description=''] - Product description (optional, trimmed)
   * @param {string} [data.category='other'] - Category (electronics, clothing, food, books, other)
   * @param {number} data.price - Price > 0 with up to 2 decimal places (required)
   * @param {number} [data.stock=0] - Stock quantity (non-negative integer)
   * @param {string} [data.status='active'] - Status (active, inactive, discontinued)
   * @returns {{success: true, data: Product} | {success: false, data: null, error: string}} Response envelope with created product (archivedAt stripped)
   * @throws Never throws; returns error envelope for validation failures or duplicate SKU
   * @note SKU uniqueness enforced across all products (active and archived); duplicate returns generic 'Invalid product data'
   * @note New products start with archivedAt: null and status: 'active'
   */
  create(data) {
    const validationErrors = validateProduct(data);
    if (validationErrors.length > 0) {
      return createResponse(false, null, validationErrors.join('; '));
    }

    const normalizedSku = data.sku.trim();
    if (productsBySku.has(normalizedSku)) {
      return createResponse(false, null, 'Invalid product data');
    }

    const product = {
      id: uuidv4(),
      name: data.name.trim(),
      sku: normalizedSku,
      description: (data.description && data.description.trim()) || '',
      category: data.category || 'other',
      price: data.price,
      stock: data.stock || 0,
      status: data.status || 'active',
      createdAt: new Date(),
      archivedAt: null
    };

    productsById.set(product.id, product);
    productsBySku.set(product.sku, product);
    return createResponse(true, sanitizeProduct(product));
  },

  /**
   * Partially updates a product by ID (PATCH semantics).
   * @param {string} id - Product UUID (v4)
   * @param {Object} patch - Fields to update (at least one required)
   * @param {string} [patch.name] - Product name (non-empty, trimmed)
   * @param {string} [patch.sku] - SKU (non-empty, trimmed, unique across all products)
   * @param {string} [patch.description] - Description (trimmed)
   * @param {string} [patch.category] - Category (electronics, clothing, food, books, other)
   * @param {number} [patch.price] - Price > 0 with up to 2 decimal places
   * @param {number} [patch.stock] - Stock (non-negative integer)
   * @param {string} [patch.status] - Status (active, inactive, discontinued)
   * @returns {{success: true, data: Product} | {success: false, data: null, error: string}} Response envelope with updated product (archivedAt stripped)
   * @throws Never throws; returns error envelope if not found, archived, validation fails, or SKU conflict
   * @note ID and createdAt are immutable (ignored if provided in patch)
   * @note SKU change updates both indexes atomically; duplicate SKU returns generic 'Invalid product data'
   * @note Archived products cannot be updated (returns 'Product not found')
   */
  update(id, patch) {
    const product = productsById.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }

    const validationErrors = validateProduct(patch, true);
    if (validationErrors.length > 0) {
      return createResponse(false, null, validationErrors.join('; '));
    }

    const allowedFields = ['name', 'sku', 'description', 'category', 'price', 'stock', 'status'];

    let newSku = product.sku;
    if (patch.sku !== undefined) {
      newSku = patch.sku.trim();
      if (newSku !== product.sku && productsBySku.has(newSku)) {
        return createResponse(false, null, 'Invalid product data');
      }
    }

    const updatedProduct = { ...product };
    for (const key of allowedFields) {
      if (patch[key] !== undefined) {
        updatedProduct[key] = typeof patch[key] === 'string' ? patch[key].trim() : patch[key];
      }
    }

    if (newSku !== product.sku) {
      productsBySku.delete(product.sku);
      productsBySku.set(newSku, updatedProduct);
    }

    productsById.set(id, updatedProduct);
    return createResponse(true, sanitizeProduct(updatedProduct));
  },

  /**
   * Soft-archives a product by setting archivedAt timestamp (does not remove record).
   * @param {string} id - Product UUID (v4)
   * @returns {{success: true, data: {message: string}} | {success: false, data: null, error: 'Product not found'}} Response envelope with archive confirmation
   * @throws Never throws; returns error envelope if not found or already archived
   * @note Archived products are excluded from findAll, findById, and findBySku
   * @note Record preserved for potential restore; SKU remains reserved
   */
  delete(id) {
    const product = productsById.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }
    product.archivedAt = new Date();
    productsById.set(id, product);
    return createResponse(true, { message: 'Product archived successfully' });
  },

  /**
   * Restores a soft-archived product by clearing archivedAt timestamp.
   * @param {string} id - Product UUID (v4)
   * @returns {{success: true, data: Product} | {success: false, data: null, error: string}} Response envelope with restored product (archivedAt stripped)
   * @throws Never throws; returns error envelope if not found or not archived
   * @note Restored product immediately reappears in findAll, findById, and findBySku
   * @note Returns 'Product is not archived' if product exists but archivedAt is null
   */
  restore(id) {
    const product = productsById.get(id);
    if (!product) {
      return createResponse(false, null, 'Product not found');
    }
    if (!isArchived(product)) {
      return createResponse(false, null, 'Product is not archived');
    }
    product.archivedAt = null;
    productsById.set(id, product);
    return createResponse(true, sanitizeProduct(product));
  }
};

export { productsById, productsBySku };