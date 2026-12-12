# Bazaaro

A full-stack online store for everyday products, built with the **MERN stack** (MongoDB, Express, React, Node.js). Bazaaro has a **multi-variant inventory system**: every product can have several colors, and every color several sizes, with its own price, stock and photos per size and color. Customers browse, order and pay by card (Stripe, test mode) or cash on delivery. Admins manage products, orders and users from a separate dashboard.

On top of the store sits a **data engineering pipeline**: Kafka events, a Bronze, Silver and Gold lakehouse with Spark, Postgres, Airflow and Metabase dashboards. See [Data engineering pipeline](#data-engineering-pipeline).

![Stack](https://img.shields.io/badge/stack-MERN-2D6A4F) ![Node](https://img.shields.io/badge/node-22-1B4332) ![License](https://img.shields.io/badge/license-ISC-lightgrey)

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Data engineering pipeline](#data-engineering-pipeline)
- [How an order flows](#how-an-order-flows)
- [Stock safety](#stock-safety)
- [Data model](#data-model)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API overview](#api-overview)
- [Security](#security)
- [Roadmap](#roadmap)

---

## Features

**Storefront**
- Home page with categories, featured products, products on sale and top-rated products
- Shop page with search, category, price filters and sorting (latest, price, rating). Filters are kept in the URL
- Product page with color and size selection. Price, stock and photos change with the chosen variant
- Cart that saves automatically, with quantity changes and a free-delivery hint
- Checkout with delivery address. Pay by card (Stripe, test mode) or cash on delivery
- Order history, order details and order cancellation (while the order is still being processed)
- Login, register and profile pages
- Fully responsive (phone, tablet, desktop)

**Admin dashboard**
- Overview with revenue, order, product and category counts and the latest orders
- Products: create, edit and delete, with colors, sizes, prices, stock and multiple photos per color
- Orders: filter by status and update status (processing, shipped, delivered, cancelled)
- Users: view accounts and delete customers

**Inventory**
- Price and stock are stored per size inside each color
- Stock is reserved when an order is placed and returned if the order is cancelled or fails
- Prices are always read from the database on the server, never trusted from the browser

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, Redux Toolkit, React Router, Tailwind CSS, react-hook-form, react-hot-toast |
| Backend | Node.js, Express 4, Mongoose, JWT, bcryptjs, Multer |
| Database | MongoDB |
| Data pipeline | Kafka, Spark 4 (PySpark), Parquet on S3 (SeaweedFS), Postgres 16, Airflow 3, Metabase, Docker Compose |
| Security | helmet, express-rate-limit, CORS allow-list |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React app<br/>Vite + Tailwind]
        Store[Redux Toolkit store<br/>auth, cart, products, orders, categories]
        UI <--> Store
    end

    subgraph Server[Express API :5000]
        MW[helmet, CORS, rate limit]
        Auth[auth middleware<br/>JWT + admin check]
        Routes[Routes<br/>auth, products, category, cart, orders]
        Ctrl[Controllers]
        Util[utils<br/>variants, query]
        MW --> Auth --> Routes --> Ctrl --> Util
    end

    DB[(MongoDB)]
    Files[/uploads<br/>product images/]

    Store -- "HTTP + JWT (axios)" --> MW
    Ctrl <--> DB
    Ctrl -- "multer saves images" --> Files
    UI -- "loads images" --> Files
```

---

## Data engineering pipeline

Besides the store, this repo contains a complete data pipeline that turns store events into dashboards. The store sends an event to Kafka for every important action (page view, cart change, order, payment, delivery). A traffic simulator adds 90 days of realistic history, including deliberate dirty data, so the pipeline has something real to clean. **The numbers below come from simulated traffic, not from real customers.**

```mermaid
flowchart LR
    API[Express API] -- events --> K[(Kafka)]
    SIM[Simulator<br/>customers + riders] -- events --> K
    K --> BW[bronze-writer<br/>Python]
    BW --> B[(Bronze<br/>raw Parquet on S3)]
    B --> S[Spark Silver job<br/>parse, validate, dedupe]
    S --> SV[(Silver<br/>clean events)]
    S --> Q[(Quarantine<br/>rejected events + reason)]
    SV --> G[Spark Gold job<br/>checks, then publish]
    G --> PG[(Postgres<br/>gold tables)]
    PG --> MB[Metabase<br/>3 dashboards]
    AF{{Airflow<br/>daily 02:00 PKT}} -. runs .-> S
    AF -. runs .-> G
```

| Layer | What it holds | Tool |
| --- | --- | --- |
| Source | Store events and simulated customer and rider events | Kafka (`bazaaro.*` topics) |
| Bronze | Raw messages exactly as they arrived, nothing fixed | Python writer, Parquet on S3 (SeaweedFS) |
| Silver | Parsed, validated, deduplicated events. Bad rows go to a quarantine table with the reason | Spark 4 |
| Gold | Business tables: daily sales, top products, cart abandonment, delivery delay | Spark to Postgres 16 |
| Orchestration | Silver then Gold, every day at 02:00 (Asia/Karachi) | Airflow 3 |
| Dashboards | Sales, Cart abandonment, Delivery, on a read-only database user | Metabase |

### How it was checked

- **Bronze:** reconciled against Kafka, so every message is accounted for. The clean 90-day backfill holds 2,475,056 messages.
- **Silver:** the simulator writes an answer key of every event it broke on purpose. Scoring Silver against it gave **0 missed and 0 false positives**. Every Bronze row is either offset duplicate, quarantined, event duplicate or Silver, and the job fails if these do not add up.
- **Gold:** quality checks run before anything is published. Tables are built in a staging schema, row counts are verified, then swapped in one transaction, so dashboards never see a half-built table.
- **Dashboards:** every SQL query was run against the real Gold tables. Metabase connects with a read-only user that can only `SELECT` from the `gold` schema.

### Dashboards

**Sales**

![Daily orders and revenue](docs/images/sales-daily.png)
![Orders by city](docs/images/sales-orders-by-city.png)
![Payment method and order status](docs/images/sales-payment-status.png)
![Top 10 products](docs/images/sales-top-products.png)

**Cart abandonment**

![Cart abandonment dashboard](docs/images/cart-abandonment.png)

**Delivery**

![Delivery dashboard](docs/images/delivery.png)

### Run the pipeline

Everything runs in Docker with Compose profiles. Create a `.env` in the repo root with `POSTGRES_PASSWORD`, `AIRFLOW_ADMIN_PASSWORD` and `METABASE_RO_PASSWORD` (random values, never committed).

```bash
docker compose --profile streaming --profile lake up -d --build   # Kafka + Bronze writer
# send events: simulator (docs/SIMULATOR.md) or the website with EVENTS_ENABLED=true
docker compose --profile silver run --rm silver                   # Bronze -> Silver
docker compose --profile gold run --rm gold                       # Silver -> Postgres Gold
docker compose --profile airflow up -d --build airflow            # daily schedule (http://localhost:8081)
docker compose --profile dashboard up -d metabase                 # dashboards (http://localhost:3000)
```

| Doc | What it covers |
| --- | --- |
| [docs/EVENTS.md](docs/EVENTS.md) | Event envelope, topics and event types |
| [docs/SIMULATOR.md](docs/SIMULATOR.md) | Traffic simulator and the dirty data it injects |
| [docs/LAKE.md](docs/LAKE.md) | Bronze and Silver, quarantine rules, scoring |
| [docs/GOLD.md](docs/GOLD.md) | Gold tables, checks and the publish pattern |
| [docs/AIRFLOW.md](docs/AIRFLOW.md) | The daily DAG |
| [docs/METABASE.md](docs/METABASE.md) | Dashboard setup and all SQL queries |

### Limitations

- The data is simulated. Rules in Silver catch the kinds of dirt the simulator creates, not every possible problem. Order item details are checked in Gold, not in Silver.
- The simulator has no product priced at Rs. 1,000 or less, so the free-delivery effect on cart abandonment is not visible yet.
- Airflow runs on a laptop with SQLite and a full refresh each run. It is a learning setup, not production.
- Metabase dashboards are stored in Metabase's own database, not in Git. The screenshots above are the record.
- Demand forecasting, cart abandonment and delivery delay models are the next step (see the roadmap).

---

## How an order flows

```mermaid
sequenceDiagram
    actor C as Customer
    participant UI as React app
    participant API as Express API
    participant DB as MongoDB

    C->>UI: Choose color and size, add to cart
    UI->>API: POST /api/cart
    API->>DB: Save cart item (server-side price)
    C->>UI: Open checkout, enter address
    UI->>API: POST /api/orders
    API->>DB: Read current price and stock of each item
    alt Enough stock
        API->>DB: Reserve stock (atomic update)
        API->>DB: Create order (status: processing)
        API->>DB: Clear cart
        API-->>UI: 201 Order created
        UI-->>C: "Order placed", go to My orders
    else Not enough stock
        API-->>UI: 400 Insufficient stock
        UI-->>C: Error message
    end
```

### Order status

```mermaid
stateDiagram-v2
    [*] --> processing: Order placed
    processing --> shipped: Admin updates
    shipped --> delivered: Admin updates
    processing --> cancelled: Customer or admin cancels
    shipped --> cancelled: Admin cancels
    cancelled --> [*]: Stock returned
    delivered --> [*]
```

A customer can cancel only while the order is `processing`. A delivered order cannot be cancelled. Cancelling returns the reserved stock.

---

## Stock safety

Two customers can try to buy the last item at the same time. Bazaaro avoids overselling by reserving stock with a single atomic database update that only succeeds while enough stock remains.

```mermaid
flowchart TD
    A[Order request] --> B[For each item: find product and variant]
    B --> C{Atomic update:<br/>stock &gt;= quantity?}
    C -- Yes --> D[Stock reduced]
    C -- No --> E[Release stock already reserved for this order]
    E --> F[Reject order: out of stock]
    D --> G{More items?}
    G -- Yes --> B
    G -- No --> H[Create order]
    H -- Fails --> E
```

---

## Data model

```mermaid
flowchart TB
    USER["<b>User</b><br/>name, email<br/>role: customer or admin<br/>phone"]
    CART["<b>Cart</b><br/>items, last activity"]
    ORDER["<b>Order</b><br/>status, payment method and status<br/>items price, shipping, total<br/>delivery address"]
    CATEGORY["<b>Category</b><br/>name, slug, image"]
    PRODUCT["<b>Product</b><br/>name, brand, unit type<br/>total stock, ratings, reviews"]
    VARIANT["<b>Variant (color)</b><br/>color name, photos"]
    SIZE["<b>Size</b><br/>size, price, cost price<br/>discount price, stock"]

    USER -- "has one" --> CART
    USER -- "places many" --> ORDER
    CATEGORY -- "groups many" --> PRODUCT
    PRODUCT -- "has many colors" --> VARIANT
    VARIANT -- "has many sizes" --> SIZE
    CART -. "items refer to" .-> PRODUCT
    ORDER -. "items keep a copy of" .-> PRODUCT
```

Delivery is free for orders over Rs. 1,000, otherwise Rs. 200.

---

## Project structure

```
bazaaro/
├── client/                     # React app (Vite)
│   ├── public/                 # favicon, placeholder image
│   └── src/
│       ├── components/
│       │   ├── admin/          # shared admin UI (header, table, stat card)
│       │   ├── common/         # Navbar, Footer, Logo, Pagination, dialogs
│       │   └── products/       # ProductCard
│       ├── pages/
│       │   ├── shop/           # Home, Shop, Product detail
│       │   ├── cart/           # Cart
│       │   ├── order/          # Checkout, My orders, Order detail
│       │   ├── auth/           # Login, Register, Profile
│       │   └── admin/          # Dashboard, Products, Orders, Users
│       ├── redux/slices/       # auth, cart, product, order, category
│       ├── services/           # axios instance
│       └── utils/              # image url, price, status helpers
└── server/
    ├── config/                 # database connection
    ├── controller/             # request handlers
    ├── middleware/             # JWT and admin checks
    ├── models/                 # Mongoose schemas
    ├── routes/                 # API routes
    ├── scripts/                # one-time maintenance scripts
    ├── utils/                  # variant stock logic, query helpers
    └── server.js               # app entry point
├── simulator/                  # traffic simulator (website load and Kafka history)
├── lake/                       # bronze writer, Spark silver and gold jobs, tests
├── airflow/                    # Dockerfile, daily DAG, tests
├── warehouse/                  # SQL for the read-only Metabase user
├── docs/                       # events, lake, gold, airflow, metabase, screenshots
└── docker-compose.yml          # all services, started with profiles
```

---

## Getting started

**Requirements:** Node.js 22 and MongoDB (local install or Docker).

### 1. Clone

```bash
git clone https://github.com/bilawal-tech/bazaaro.git
cd bazaaro
```

### 2. Start MongoDB

With Docker:

```bash
docker run -d --name bazaaro-mongo -p 27017:27017 mongo:7
```

### 3. Run the server

```bash
cd server
npm install
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Open `server/.env` and set `JWT_SECRET`. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then start the API:

```bash
npm run dev                 # http://localhost:5000
```

### 4. Run the client

```bash
cd client
npm install
cp .env.example .env        # optional: footer contact and social links
npm run dev                 # http://localhost:5173
```

### 5. Create an admin account

Register a normal account on the website, then change its role in MongoDB:

```bash
docker exec -it bazaaro-mongo mongosh bazaaro --eval 'db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })'
```

Log in again and the **Admin** bar appears under the navigation.

### Useful commands

| Where | Command | What it does |
| --- | --- | --- |
| `server` | `npm run dev` | Start the API with auto-reload |
| `server` | `npm start` | Start the API |
| `client` | `npm run dev` | Start the Vite dev server |
| `client` | `npm run build` | Production build into `client/dist` |
| `client` | `npm run lint` | Run ESLint |

---

## Environment variables

**Server (`server/.env`)**

| Variable | Required | Description |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Secret used to sign login tokens. The server will not start without it |
| `MONGO_URI` | Yes | MongoDB connection string, for example `mongodb://localhost:27017/bazaaro` |
| `PORT` | No | API port (default `5000`) |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `CLIENT_URL` | No | Allowed frontend origin(s), comma separated (default `http://localhost:5173`) |
| `RATE_LIMIT_MAX` | No | Max API requests per IP per 15 minutes (default `600`) |
| `RATE_LIMIT_DISABLED` | No | Set to `true` for load tests |

**Client (`client/.env`)**

| Variable | Description |
| --- | --- |
| `VITE_BACKEND_URL` | API server URL (default `http://localhost:5000`) |
| `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE` | Shown in the footer when set |
| `VITE_INSTAGRAM_URL`, `VITE_FACEBOOK_URL`, `VITE_X_URL` | Footer social links. Empty values are hidden |

---

## API overview

All routes start with `/api`. Routes marked **auth** need a login token, and **admin** needs an admin account.

| Area | Method and route | Access |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login` | Public |
| | `GET /auth/profile`, `PUT /auth/profile` | Auth |
| | `GET /auth/users`, `DELETE /auth/users/:id` | Admin |
| Products | `GET /products`, `GET /products/:id`, `GET /products/slug/:slug` | Public |
| | `POST /products`, `PUT /products/:id`, `DELETE /products/:id` | Admin |
| | `POST /products/:id/reviews`, `DELETE /products/:id/reviews` | Auth |
| Categories | `GET /category/all`, `GET /category/:slug` | Public |
| | `POST /category/create`, `PUT /category/:id`, `DELETE /category/:id` | Admin |
| Cart | `GET /cart`, `POST /cart`, `PUT /cart/:itemId`, `DELETE /cart/:itemId`, `DELETE /cart` | Auth |
| Orders | `POST /orders`, `GET /orders/my`, `GET /orders/:id`, `PUT /orders/:id/cancel` | Auth |
| | `GET /orders`, `PUT /orders/:id/status` | Admin |

Product list query options: `page`, `limit`, `search`, `category`, `minprice`, `maxprice`, `sortby`, `instock`.

---

## Security

- Passwords are hashed with bcrypt, and login uses signed JWT tokens
- Admin routes are checked on the server, not only hidden in the interface
- `helmet` security headers and a CORS allow-list (`CLIENT_URL`)
- Rate limits on the whole API, and stricter limits on login (10 failed tries per 15 minutes) and register (10 per hour)
- Request body size limit, search input escaped, page size capped
- Image uploads are limited to JPG, PNG, WEBP, AVIF or GIF, 5 MB each, and the uploads folder is kept out of Git
- Prices and totals are calculated on the server

---

## Roadmap

- Fix the simulator prices (some products at Rs. 1,000 or less), then regenerate the data
- Machine learning on the Gold data: demand forecast, cart abandonment and delivery delay
- Delivery riders in the real store (today they exist only in the simulator)
- CI/CD and deployment

---

## Author

Built by **Bilawal Azeem**.