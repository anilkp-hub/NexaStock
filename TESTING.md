# Testing

## Automated API and database tests: `npm test`
12 tests, all passing at packaging time (Linux, Node 22.24):
seeding and ledger consistency; product, category and supplier CRUD; validation and duplicate SKU;
stock in, out and adjustment; negative-stock rejection; rollback when the history insert fails;
search, filter and sort; dashboard totals against the database; CSV exports and formula escaping; settings and demo reset.

## Browser checks
Run once at packaging time with Playwright in Chromium on Linux (the script is not included). 19 checks passed with no console errors:
dashboard and charts; supplier, category and product create/edit; image upload; filters and sorting; CSV downloads;
stock in/out/adjust; alerts; transaction filters; global search; delete guards; reports; settings; dark mode;
sidebar collapse; demo reset; no page overflow at 375 px on any screen, and the mobile menu.
This found one bug (quick filter changes could restore a cleared search), fixed by disabling router transitions in `client/src/main.tsx`.

## Not tested
`START.bat` on Windows, macOS, Safari, Firefox, real phones, large data volumes and simultaneous users.

## Manual smoke test
1. Start the app; the dashboard shows 25 products.
2. Add a product with quantity 5 and minimum 2.
3. Inventory → Stock out 3. It appears under low-stock alerts.
4. Stock out 10. It is rejected.
5. Reports → Valuation CSV downloads.
6. Restart the app; your product is still there.
