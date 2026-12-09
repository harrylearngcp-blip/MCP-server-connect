import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const products = new Map();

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

export const productModel = {
  findAll(filters = {}) {
    let result = Array.from(products.values()).filter(p => !isArchived(p));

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

    return createResponse(true, result);
  },

  findById(id) {
    const product = products.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }
    return createResponse(true, product);
  },

  findBySku(sku) {
    for (const product of products.values()) {
      if (product.sku === sku && !isArchived(product)) {
        return createResponse(true, product);
      }
    }
    return createResponse(false, null, 'Product not found');
  },

  create(data) {
    const validationErrors = validateProduct(data);
    if (validationErrors.length > 0) {
      return createResponse(false, null, validationErrors.join('; '));
    }

    const existingSku = this.findBySku(data.sku);
    if (existingSku.success) {
      return createResponse(false, null, 'SKU already exists');
    }

    const product = {
      id: uuidv4(),
      name: data.name.trim(),
      sku: data.sku.trim(),
      description: (data.description && data.description.trim()) || '',
      category: data.category || 'other',
      price: data.price,
      stock: data.stock || 0,
      status: data.status || 'active',
      createdAt: new Date(),
      archivedAt: null
    };

    products.set(product.id, product);
    return createResponse(true, product);
  },

  update(id, patch) {
    const product = products.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }

    const validationErrors = validateProduct(patch, true);
    if (validationErrors.length > 0) {
      return createResponse(false, null, validationErrors.join('; '));
    }

    if (patch.sku && patch.sku !== product.sku) {
      const existingSku = this.findBySku(patch.sku);
      if (existingSku.success) {
        return createResponse(false, null, 'SKU already exists');
      }
    }

    const updatedProduct = {
      ...product,
      name: (patch.name !== undefined ? patch.name.trim() : product.name),
      sku: (patch.sku !== undefined ? patch.sku.trim() : product.sku),
      description: patch.description !== undefined ? patch.description.trim() : product.description,
      category: patch.category !== undefined ? patch.category : product.category,
      price: patch.price !== undefined ? patch.price : product.price,
      stock: patch.stock !== undefined ? patch.stock : product.stock,
      status: patch.status !== undefined ? patch.status : product.status
    };

    products.set(id, updatedProduct);
    return createResponse(true, updatedProduct);
  },

  delete(id) {
    const product = products.get(id);
    if (!product || isArchived(product)) {
      return createResponse(false, null, 'Product not found');
    }
    product.archivedAt = new Date();
    products.set(id, product);
    return createResponse(true, { message: 'Product archived successfully' });
  },

  restore(id) {
    const product = products.get(id);
    if (!product) {
      return createResponse(false, null, 'Product not found');
    }
    if (!isArchived(product)) {
      return createResponse(false, null, 'Product is not archived');
    }
    product.archivedAt = null;
    products.set(id, product);
    return createResponse(true, product);
  }
};