# Product Management API

A RESTful API for managing products with full CRUD operations, query filtering, soft-archive (delete/restore), and comprehensive validation. Built with Express.js, Node.js, and ES Modules. Uses a dual-index in-memory store (Map by ID + Map by SKU) for O(1) lookups, UUID v4 identifiers, and a consistent `{success, data, error}` response envelope.

## Prerequisites

- **Node.js** v20 or later
- **npm** v10 or later

## Installation

```bash
git clone <repository-url>
cd product-management-api
npm install
```

## Running the Server

```bash
# Development (with auto-reload if nodemon configured)
npm start

# Production
NODE_ENV=production npm start
```

Server listens on **http://localhost:3000** by default (configurable via `PORT` env var).

## Running Tests

```bash
# Unit tests (31 tests)
npm test

# Integration tests (22 tests)
node test-api-runner.mjs

# All tests (unit + integration)
npm test && node test-api-runner.mjs

# Coverage report
npm run test:coverage
```

## API Endpoints

| Method | Path | Description | Example curl |
|--------|------|-------------|--------------|
| GET | `/products` | List all non-archived products with optional filters | `curl "http://localhost:3000/products?category=electronics&status=active&inStock=true"` |
| GET | `/products/:id` | Get a single product by UUID | `curl "http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000"` |
| POST | `/products` | Create a new product | `curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d '{"name":"Wireless Headphones","sku":"WH-001","price":299.99,"category":"electronics","stock":50,"description":"Noise cancelling"}'` |
| PATCH | `/products/:id` | Partially update a product | `curl -X PATCH http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000 -H "Content-Type: application/json" -d '{"price":199.99,"stock":25}'` |
| DELETE | `/products/:id` | Soft-archive a product (sets `archivedAt`) | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000` |
| DELETE | `/products/:id/restore` | Restore a soft-archived product | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000/restore` |

> **Rate limiting**: Write endpoints (POST, PATCH, DELETE) are limited to 30 requests/minute per IP in production.
>
> **Status codes**: 200 (success), 201 (created), 400 (validation error), 404 (not found/archived), 409 (duplicate SKU), 422 (unprocessable, e.g. price > 2 decimals), 500 (server error)

## Query Parameters for GET /products

| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `category` | string | Filter by category (`electronics`, `clothing`, `food`, `books`, `other`) | `?category=electronics` |
| `status` | string | Filter by status (`active`, `inactive`, `discontinued`) | `?status=active` |
| `minPrice` | number | Minimum price (inclusive) | `?minPrice=10` |
| `maxPrice` | number | Maximum price (inclusive) | `?maxPrice=500` |
| `inStock` | string | `true` for stock > 0, `false` for stock === 0 | `?inStock=true` |
| `search` | string | Case-insensitive substring match on name, SKU, or description | `?search=wireless` |

Multiple filters can be combined: `?category=electronics&minPrice=50&maxPrice=500&inStock=true`

## Product Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string (UUID v4) | Auto-generated | Unique identifier |
| `name` | string | Yes | Product name (non-empty, trimmed) |
| `sku` | string | Yes | Stock Keeping Unit (unique, non-empty, trimmed) |
| `description` | string | No | Product description (trimmed, defaults to `''`) |
| `category` | string | No | One of: `electronics`, `clothing`, `food`, `books`, `other` (default: `other`) |
| `price` | number | Yes | Positive number with up to 2 decimal places |
| `stock` | integer | No | Non-negative integer (default: `0`) |
| `status` | string | No | One of: `active`, `inactive`, `discontinued` (default: `active`) |
| `createdAt` | string (ISO 8601) | Auto-generated | Creation timestamp |
| `archivedAt` | string (ISO 8601) \| null | Internal | Null for active products; set on soft-delete. **Never returned in API responses.** |

### Response Envelope

All endpoints return a consistent envelope:

```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

Error responses:

```json
{
  "success": false,
  "data": null,
  "error": "Human-readable error message"
}
```

## Project Folder Structure

```
product-management-api/
├── src/
│   ├── index.js                 # Entry point (starts server on port 3000)
│   ├── app.js                   # Express app factory
│   ├── controllers/
│   │   └── productController.js # 6 route handlers (wrapped with catchAsync)
│   ├── middleware/
│   │   ├── catchAsync.js        # Async error wrapper
│   │   └── errorHandler.js      # Global error + 404 handlers
│   ├── models/
│   │   └── product.js           # Core model (dual Map, validation, sanitize)
│   ├── routes/
│   │   └── products.js          # Router with validators + rate limiting
│   └── validators/
│       └── productValidator.js  # express-validator chains (create/update/filters)
├── tests/
│   ├── product.model.test.js    # 31 unit tests (node:test + assert)
│   └── products.api.test.js     # 22 integration tests (supertest)
├── test-runner.mjs              # Unit test runner
├── test-api-runner.mjs          # Integration test runner
├── package.json
└── README.md
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | Set to `production` to enable rate limiting; `test` disables rate limiting for test suite |

## Contributing

1. Fork the repository and create a feature branch.
2. Write tests for new functionality (unit + integration).
3. Ensure all 53 tests pass (`npm run test:all`).
4. Follow existing code style: ES Modules, arrow functions, async/await, const over let, template literals.
5. Submit a PR with a clear description of changes.

## License

MIT License — see [LICENSE](LICENSE) for details.