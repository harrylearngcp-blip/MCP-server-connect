import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { productModel } from '../src/models/product.js';

describe('productModel.delete()', () => {
  test('archives the product (soft delete)', () => {
    const p = productModel.create({
      name: 'Test Product', sku: 'TP-001',
      category: 'other', price: 9.99, stock: 10
    });
    productModel.delete(p.data.id);
    const all = productModel.findAll({});
    assert.strictEqual(all.data.length, 0); // archived products excluded from findAll
  });

  test('restore() brings back archived product', () => {
    const p = productModel.create({
      name: 'Test Product 2', sku: 'TP-002',
      category: 'other', price: 9.99, stock: 10
    });
    productModel.delete(p.data.id);
    const restored = productModel.restore(p.data.id);
    assert.strictEqual(restored.success, true);
    assert.strictEqual(restored.data.archivedAt, null);

    const all = productModel.findAll({});
    assert.strictEqual(all.data.length, 1);
  });
});