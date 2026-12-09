import request from 'supertest';
import { createApp } from './src/app.js';
import { productsById, productsBySku } from './src/models/product.js';
import assert from 'assert';

process.env.NODE_ENV = 'test';

let app;
let server;

let passed = 0;
let failed = 0;

function resetStore() {
  productsById.clear();
  productsBySku.clear();
}

async function createTestProducts() {
  const p1 = { name: 'Wireless Headphones', sku: 'WH-001', category: 'electronics', price: 299.99, stock: 50, description: 'Noise cancelling wireless headphones' };
  const p2 = { name: 'T-Shirt', sku: 'TSH-001', category: 'clothing', price: 19.99, stock: 0, description: 'Cotton t-shirt' };

  const r1 = await request(server).post('/products').send(p1);
  const r2 = await request(server).post('/products').send(p2);

  // Verify they exist
  const verify = await request(server).get('/products');
}

async function runTest(name, fn) {
  try {
    if (globalThis.__beforeEach) {
      await globalThis.__beforeEach();
    }
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

async function describe(name, tests) {
  console.log(`\n${name}`);
  await tests();
}

async function runTestsSequentially(testFns) {
  for (const fn of testFns) {
    await fn();
  }
}

async function beforeEach(fn) {
  globalThis.__beforeEach = fn;
}

const originalRunTest = runTest;
globalThis.runTest = async (name, fn) => {
  if (globalThis.__beforeEach) {
    await globalThis.__beforeEach();
  }
  await originalRunTest(name, fn);
};

async function main() {
  resetStore();
  app = createApp();
  server = app.listen(0);
  // Wait for server to be ready
  await new Promise(resolve => setTimeout(resolve, 100));

  await describe('GET /products', async () => {
    beforeEach(async () => {
      resetStore();
      await createTestProducts();
    });

    await runTest('returns 200 and an array', async () => {
      const res = await request(server).get('/products');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.data));
      assert.strictEqual(res.body.success, true);
    });

    await runTest('returns only non-archived products', async () => {
      const allBefore = await request(server).get('/products');
      const created = allBefore.body.data[0];

      await request(server).delete(`/products/${created.id}`);

      const res = await request(server).get('/products');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.length, 1);
      assert.strictEqual(res.body.data[0].sku, 'TSH-001');
    });

    await runTest('?category=electronics returns only matching products', async () => {
      const res = await request(server).get('/products?category=electronics');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.length, 1);
      assert.strictEqual(res.body.data[0].category, 'electronics');
      assert.strictEqual(res.body.data[0].sku, 'WH-001');
    });

    await runTest('?minPrice and ?maxPrice filter correctly', async () => {
      const res = await request(server).get('/products?minPrice=20&maxPrice=300');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.length, 1);
      assert.strictEqual(res.body.data[0].sku, 'WH-001');
    });

    await runTest('?inStock=true returns products with stock > 0', async () => {
      const res = await request(server).get('/products?inStock=true');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.length, 1);
      assert.strictEqual(res.body.data[0].sku, 'WH-001');
      assert.ok(res.body.data[0].stock > 0);
    });

    await runTest('?search=<term> matches on name and description', async () => {
      const res = await request(server).get('/products?search=wireless');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.length, 1);
      assert.strictEqual(res.body.data[0].sku, 'WH-001');
    });
  });

  await describe('GET /products/:id', async () => {
    beforeEach(async () => {
      resetStore();
      await createTestProducts();
    });

    await runTest('returns 200 with the correct product', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      const res = await request(server).get(`/products/${created.id}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.id, created.id);
      assert.strictEqual(res.body.data.sku, created.sku);
    });

    await runTest('returns 404 for an unknown id', async () => {
      const res = await request(server).get('/products/00000000-0000-0000-0000-000000000000');
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('returns 404 for an archived product id', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      await request(server).delete(`/products/${created.id}`);

      const res = await request(server).get(`/products/${created.id}`);
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.success, false);
    });
  });

  await describe('POST /products', async () => {
    beforeEach(resetStore);

    await runTest('returns 201 with the created product including id and createdAt', async () => {
      const res = await request(server)
        .post('/products')
        .send({ name: 'New Product', sku: 'NP-001', category: 'electronics', price: 99.99, stock: 10 });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.data.id);
      assert.match(res.body.data.id, /^[0-9a-f-]{36}$/);
      assert.ok(res.body.data.createdAt);
      assert.strictEqual(res.body.data.name, 'New Product');
      assert.strictEqual(res.body.data.sku, 'NP-001');
      assert.strictEqual(res.body.data.status, 'active');
      assert.strictEqual('archivedAt' in res.body.data, false);
    });

    await runTest('returns 400 when name is missing', async () => {
      const res = await request(server)
        .post('/products')
        .send({ sku: 'NP-001', price: 99.99 });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('returns 400 when sku is missing', async () => {
      const res = await request(server)
        .post('/products')
        .send({ name: 'New Product', price: 99.99 });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('returns 400 when price is negative', async () => {
      const res = await request(server)
        .post('/products')
        .send({ name: 'New Product', sku: 'NP-001', price: -10 });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('returns 400 when sku already exists (model returns 400 for duplicate)', async () => {
      await request(server)
        .post('/products')
        .send({ name: 'Product 1', sku: 'DUPLICATE', price: 10 });

      const res = await request(server)
        .post('/products')
        .send({ name: 'Product 2', sku: 'DUPLICATE', price: 20 });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });
  });

  await describe('PATCH /products/:id', async () => {
    beforeEach(async () => {
      resetStore();
      await createTestProducts();
    });

    await runTest('returns 200 with only the patched fields changed', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];
      const originalName = created.name;
      const originalSku = created.sku;

      const res = await request(server)
        .patch(`/products/${created.id}`)
        .send({ price: 199.99, stock: 25 });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.price, 199.99);
      assert.strictEqual(res.body.data.stock, 25);
      assert.strictEqual(res.body.data.name, originalName);
      assert.strictEqual(res.body.data.sku, originalSku);
      assert.strictEqual(res.body.data.id, created.id);
    });

    await runTest('returns 404 for an unknown id', async () => {
      const res = await request(server)
        .patch('/products/00000000-0000-0000-0000-000000000000')
        .send({ price: 50 });

      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('returns 400 when the body is empty (validation requires at least one field)', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      const res = await request(server)
        .patch(`/products/${created.id}`)
        .send({});

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });

    await runTest('does not allow updating id', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      const res = await request(server)
        .patch(`/products/${created.id}`)
        .send({ id: '00000000-0000-0000-0000-000000000000' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.id, created.id);
    });

    await runTest('does not allow updating sku to an existing one (returns 400)', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];
      const otherSku = all.body.data[1].sku;

      const res = await request(server)
        .patch(`/products/${created.id}`)
        .send({ sku: otherSku });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    });
  });

  await describe('DELETE /products/:id', async () => {
    beforeEach(async () => {
      resetStore();
      await createTestProducts();
    });

    await runTest('returns 200 with archived message', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      const res = await request(server).delete(`/products/${created.id}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.match(res.body.data.message, /archived/i);
    });

    await runTest('subsequent GET /products/:id returns 404', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      await request(server).delete(`/products/${created.id}`);
      const res = await request(server).get(`/products/${created.id}`);

      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.success, false);
    });
  });

  await describe('DELETE /products/:id/restore', async () => {
    beforeEach(async () => {
      resetStore();
      await createTestProducts();
    });

    await runTest('returns 200 and product reappears in GET /products', async () => {
      const all = await request(server).get('/products');
      const created = all.body.data[0];

      await request(server).delete(`/products/${created.id}`);

      const restoreRes = await request(server).delete(`/products/${created.id}/restore`);
      assert.strictEqual(restoreRes.status, 200);
      assert.strictEqual(restoreRes.body.success, true);
      assert.strictEqual('archivedAt' in restoreRes.body.data, false);

      const listRes = await request(server).get('/products');
      assert.strictEqual(listRes.body.data.length, 2);
      assert.ok(listRes.body.data.find(p => p.id === created.id));
    });
  });

  console.log(`\n\nResults: ${passed} passed, ${failed} failed`);
  server.close();
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});