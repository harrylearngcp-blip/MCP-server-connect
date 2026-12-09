import { productModel } from './src/models/product.js';

const p = productModel.create({ name: 'Test Product', sku: 'TP-001', category: 'other', price: 9.99, stock: 10 });
console.log('Created:', p.data.id);

productModel.delete(p.data.id);
console.log('Deleted (archived)');

const all = productModel.findAll({});
console.log('findAll response:', JSON.stringify(all, null, 2));
console.log('all.data.length:', all.data.length);
console.log('Expected: 0');
console.log('Test passes:', all.data.length === 0);