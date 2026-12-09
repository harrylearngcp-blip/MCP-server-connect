import { productModel, productsById, productsBySku } from './src/models/product.js';
import assert from 'assert';

let passed = 0;
let failed = 0;

function resetStore() {
  productsById.clear();
  productsBySku.clear();
}

function runTest(name, fn) {
  resetStore();
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function describe(name, tests) {
  console.log(`\n${name}`);
  tests();
}

describe('productModel.create()', () => {
  runTest('returns a product with all required fields including a uuid id', () => {
    const result = productModel.create({
      name: 'Test Product',
      sku: 'TP-001',
      category: 'electronics',
      price: 99.99,
      stock: 10,
      description: 'A test product'
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.data.id, 'id should be present');
    assert.match(result.data.id, /^[0-9a-f-]{36}$/, 'id should be a valid UUID');
    assert.strictEqual(result.data.name, 'Test Product');
    assert.strictEqual(result.data.sku, 'TP-001');
    assert.strictEqual(result.data.category, 'electronics');
    assert.strictEqual(result.data.price, 99.99);
    assert.strictEqual(result.data.stock, 10);
    assert.strictEqual(result.data.description, 'A test product');
    assert.strictEqual(result.data.status, 'active');
    assert.strictEqual('archivedAt' in result.data, false, 'archivedAt should be stripped from response');
    assert.ok(result.data.createdAt instanceof Date, 'createdAt should be a Date');
  });

  runTest('sets status to "active" and strips archivedAt from response', () => {
    const result = productModel.create({
      name: 'Minimal Product',
      sku: 'MP-001',
      price: 10.00
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.status, 'active');
    assert.strictEqual('archivedAt' in result.data, false, 'archivedAt should be stripped from response');
  });

  runTest('throws if name is missing', () => {
    const result = productModel.create({
      sku: 'TP-001',
      price: 10.00
    });

    assert.strictEqual(result.success, false);
    assert.match(result.error, /name/);
  });

  runTest('throws if sku is missing', () => {
    const result = productModel.create({
      name: 'Test Product',
      price: 10.00
    });

    assert.strictEqual(result.success, false);
    assert.match(result.error, /sku/);
  });

  runTest('throws if price is zero', () => {
    const result = productModel.create({
      name: 'Test Product',
      sku: 'TP-001',
      price: 0
    });

    assert.strictEqual(result.success, false);
    assert.match(result.error, /price/);
  });

  runTest('throws if price is negative', () => {
    const result = productModel.create({
      name: 'Test Product',
      sku: 'TP-001',
      price: -5.00
    });

    assert.strictEqual(result.success, false);
    assert.match(result.error, /price/);
  });

  runTest('throws if a product with the same sku already exists', () => {
    productModel.create({ name: 'Product 1', sku: 'DUPLICATE', price: 10 });
    const result = productModel.create({ name: 'Product 2', sku: 'DUPLICATE', price: 20 });

    assert.strictEqual(result.success, false);
    assert.match(result.error, /invalid product data/i);
  });
});

describe('productModel.findAll()', () => {
  runTest('returns empty array when the store is empty', () => {
    const result = productModel.findAll({});
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.data, []);
  });

  runTest('returns all non-archived products', () => {
    const p1 = productModel.create({ name: 'Product 1', sku: 'P1', price: 10 });
    const p2 = productModel.create({ name: 'Product 2', sku: 'P2', price: 20 });
    productModel.delete(p1.data.id);

    const result = productModel.findAll({});
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].sku, 'P2');
  });

  runTest('returns only products matching the category', () => {
    productModel.create({ name: 'Laptop', sku: 'LAP-001', category: 'electronics', price: 999 });
    productModel.create({ name: 'T-Shirt', sku: 'TSH-001', category: 'clothing', price: 19.99 });
    productModel.create({ name: 'Book', sku: 'BOOK-001', category: 'books', price: 14.99 });

    const result = productModel.findAll({ category: 'electronics' });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].sku, 'LAP-001');
  });

  runTest('returns products with price within the range (inclusive)', () => {
    productModel.create({ name: 'Cheap', sku: 'C-001', price: 5 });
    productModel.create({ name: 'Mid', sku: 'M-001', price: 50 });
    productModel.create({ name: 'Expensive', sku: 'E-001', price: 200 });

    const result = productModel.findAll({ minPrice: 10, maxPrice: 100 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].sku, 'M-001');
  });

  runTest('returns only products with stock > 0 when inStock=true', () => {
    productModel.create({ name: 'In Stock', sku: 'IN-001', price: 10, stock: 5 });
    productModel.create({ name: 'Out of Stock', sku: 'OUT-001', price: 20, stock: 0 });

    const result = productModel.findAll({ inStock: 'true' });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].sku, 'IN-001');
  });

  runTest('returns products whose name or description contains the search term', () => {
    productModel.create({ name: 'Wireless Mouse', sku: 'WM-001', price: 29.99, description: 'Bluetooth mouse' });
    productModel.create({ name: 'Keyboard', sku: 'KB-001', price: 49.99, description: 'Mechanical wireless keyboard' });
    productModel.create({ name: 'Monitor', sku: 'MON-001', price: 199.99 });

    const result = productModel.findAll({ search: 'wireless' });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 2);
    const skus = result.data.map(p => p.sku).sort();
    assert.deepStrictEqual(skus, ['KB-001', 'WM-001']);
  });
});

describe('productModel.findById()', () => {
  runTest('returns the correct product', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const result = productModel.findById(created.data.id);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.id, created.data.id);
    assert.strictEqual(result.data.sku, 'TEST-001');
  });

  runTest('returns error for unknown id', () => {
    const result = productModel.findById('00000000-0000-0000-0000-000000000000');

    assert.strictEqual(result.success, false);
    assert.match(result.error, /not found/i);
  });

  runTest('returns error for an archived product id', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);
    const result = productModel.findById(created.data.id);

    assert.strictEqual(result.success, false);
    assert.match(result.error, /not found/i);
  });
});

describe('productModel.findBySku()', () => {
  runTest('returns the correct product', () => {
    productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const result = productModel.findBySku('TEST-001');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.sku, 'TEST-001');
  });

  runTest('returns error for unknown sku', () => {
    const result = productModel.findBySku('UNKNOWN-SKU');

    assert.strictEqual(result.success, false);
    assert.match(result.error, /not found/i);
  });
});

describe('productModel.update()', () => {
  runTest('updates only the provided fields', () => {
    const created = productModel.create({
      name: 'Original',
      sku: 'ORIG-001',
      price: 100,
      stock: 10,
      category: 'electronics',
      description: 'Original description'
    });

    const result = productModel.update(created.data.id, { price: 150, stock: 5 });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.price, 150);
    assert.strictEqual(result.data.stock, 5);
    assert.strictEqual(result.data.name, 'Original');
    assert.strictEqual(result.data.sku, 'ORIG-001');
    assert.strictEqual(result.data.category, 'electronics');
    assert.strictEqual(result.data.description, 'Original description');
  });

  runTest('does not allow overwriting id', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const newId = '00000000-0000-0000-0000-000000000000';

    const result = productModel.update(created.data.id, { id: newId });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.id, created.data.id);
    assert.notStrictEqual(result.data.id, newId);
  });

  runTest('does not allow overwriting createdAt', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const originalCreatedAt = created.data.createdAt;
    const newDate = new Date('2020-01-01T00:00:00Z').toISOString();

    const result = productModel.update(created.data.id, { createdAt: newDate });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.createdAt.toISOString(), originalCreatedAt.toISOString());
  });
});

describe('productModel.delete()', () => {
  runTest('sets archivedAt (soft archive, record is kept)', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const result = productModel.delete(created.data.id);

    assert.strictEqual(result.success, true);
    assert.match(result.data.message, /archived/i);
  });

  runTest('archived product excluded from findAll()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);

    const result = productModel.findAll({});
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 0);
  });

  runTest('archived product excluded from findById()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);

    const result = productModel.findById(created.data.id);
    assert.strictEqual(result.success, false);
  });

  runTest('archived product excluded from findBySku()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);

    const result = productModel.findBySku('TEST-001');
    assert.strictEqual(result.success, false);
  });
});

describe('productModel.restore()', () => {
  runTest('clears archivedAt', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);
    const restored = productModel.restore(created.data.id);

    assert.strictEqual(restored.success, true);
    assert.strictEqual('archivedAt' in restored.data, false);
  });

  runTest('restored product reappears in findAll()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);
    productModel.restore(created.data.id);

    const result = productModel.findAll({});
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].sku, 'TEST-001');
  });

  runTest('restored product reappears in findById()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);
    productModel.restore(created.data.id);

    const result = productModel.findById(created.data.id);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.sku, 'TEST-001');
  });

  runTest('restored product reappears in findBySku()', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    productModel.delete(created.data.id);
    productModel.restore(created.data.id);

    const result = productModel.findBySku('TEST-001');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data.sku, 'TEST-001');
  });

  runTest('throws if product is not archived', () => {
    const created = productModel.create({ name: 'Test', sku: 'TEST-001', price: 10 });
    const result = productModel.restore(created.data.id);

    assert.strictEqual(result.success, false);
    assert.match(result.error, /not archived/i);
  });

  runTest('throws for unknown id', () => {
    const result = productModel.restore('00000000-0000-0000-0000-000000000000');

    assert.strictEqual(result.success, false);
    assert.match(result.error, /not found/i);
  });
});

console.log(`\n\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);