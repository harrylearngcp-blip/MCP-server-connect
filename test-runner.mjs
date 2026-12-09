import { productModel } from './src/models/product.js';
import assert from 'assert';

console.log('Running productModel tests...\n');

// Test 1: delete archives product (soft delete)
console.log('Test 1: delete archives product (soft delete)');
const p1 = productModel.create({
  name: 'Test Product', sku: 'TP-001',
  category: 'other', price: 9.99, stock: 10
});
productModel.delete(p1.data.id);
const all1 = productModel.findAll({});
assert.strictEqual(all1.data.length, 0);
console.log('  PASSED: findAll returns 0 products after delete\n');

// Test 2: restore brings back archived product
console.log('Test 2: restore() brings back archived product');
const p2 = productModel.create({
  name: 'Test Product 2', sku: 'TP-002',
  category: 'other', price: 9.99, stock: 10
});
productModel.delete(p2.data.id);
const restored = productModel.restore(p2.data.id);
assert.strictEqual(restored.success, true);
assert.strictEqual('archivedAt' in restored.data, false);

const all2 = productModel.findAll({});
assert.strictEqual(all2.data.length, 1);
console.log('  PASSED: restored product appears in findAll\n');

console.log('All tests passed!');