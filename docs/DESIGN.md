# Bazaaro design system

All colours live as CSS variables in `client/src/index.css` (`:root` = light, `.dark` = dark).
Tailwind names (`brand-*`, `accent-*`, `ink`, `line`, `surface`, `paper`, `support`, `touch`) point at those variables,
so components never hard-code a hex value and both themes work automatically.

| Token | Light | Dark |
|---|---|---|
| `surface` (page) | sand | indigo |
| `paper` (cards, inputs, navbar) | light sand | lighter indigo |
| `brand-*` (buttons, links) | cobalt | celadon |
| `accent-*` / `support` | terracotta | gold / celadon |
| `on-brand`, `on-accent` | text on a brand / accent button | |

## Rules
- Use `bg-paper` (not `bg-white`) for cards, `text-on-brand` on `bg-brand-800`, `text-on-accent` on `bg-accent-400`.
- Dark mode toggle: `ThemeToggle` in the navbar. Choice is saved in `localStorage.theme`; without it the device setting is used.
  `/admin` pages stay light until the admin redesign.
- Shared pieces: `Loader`, `ErrorState`, `SuccessState` (`StateViews.jsx`), `ConfirmDialog`, `PasswordInput`,
  `TopProgress`, `BackToTop`, `CookieBanner`, `ContactButton`.
- Cookie banner: "Essential only" stops the page-view events (`utils/consent.js`).
- Contact button reads `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE`, `VITE_SUPPORT_WHATSAPP` from `client/.env`.
- Animations respect `prefers-reduced-motion`.

## Departments
- 14 departments are Categories with `isDepartment: true` (see `server/utils/departments.js`).
  Create/update them in the database with `node scripts/seedDepartments.js` (run from `server/`, `--dry` to preview; safe to rerun).
- Pictures: `client/public/images/departments/<slug>.jpg` (see the README there). Missing picture = coloured circle with icon.
- Per-department theme: wrap a page in `data-dept="<theme>"` and `bg-support`, `text-support`, `bg-support-soft` follow that department.

## Department page and demo products
- `/department/<slug>`: header, brand slider (brands come from the products' `brand` field), sort, products. Brand is kept in the URL (`?brand=Oppo`).
- Demo products for every department: `node scripts/seedDemoProducts.js` (run from `server/`; `--dry` to preview, `--remove` deletes only the products it made).

## Product page, cart, auth, search
- Product page: breadcrumb to the department, "Added to cart" state with a View cart link, low-stock note, related products (same brand and department), last updated date.
- Cart: free-delivery progress bar, confirm dialog before "Clear cart", suggestions row.
- Login / Register / Password pages share `AuthShell` (side panel on large screens). Register shows a password strength bar.
- Navbar search (`SearchBox`): suggestions for departments and products while typing, keyboard Up/Down/Enter/Esc.

## Checkout, orders, profile, 404
- Checkout pre-fills the address from the profile and asks for confirmation before placing the order.
- After an order is placed the Orders page shows an "Order placed" success box (passed through router state, dismissible).
- Profile has a header with initials and member-since date, and a password strength bar. The 404 page offers search and department links.

## Admin dashboard (ui-9)

- `GET /api/admin/stats` (admin only) returns last-30-day numbers in one call: totals, 7-day change, daily series (Asia/Karachi days), status/payment counts, top products/cities, live delivery counts, low stock. Cancelled orders are left out of revenue and orders.
- Charts are hand-drawn SVG in `client/src/components/admin/charts.jsx` (Sparkline, AreaChart, Donut, BarList). No chart library. The area chart also works with the left/right arrow keys.
- Admin pages stay light-only for now.

## Rider page (ui-10)

- Header banner (brand colour) with name, city and last updated time. Segmented tabs. "My deliveries" shows a summary (orders to deliver, cash to collect).
- Each card has a coloured left edge, a 4-step progress line (`components/rider/DeliverySteps.jsx`) and large tap-friendly buttons. Dialogs animate like the rest of the store.
- Works in light and dark mode through the design tokens.
