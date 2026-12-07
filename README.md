# FoodResQ

A food-surplus redistribution prototype. It helps donors describe available food and pickup windows, and ranks nearby receivers by distance, quantity, urgency, category, and capacity.

[Open the read-only FoodResQ demo](https://alanjoyes-foodresq.onrender.com/)

## Browse the sample listings

Use Node.js 22+ and npm.

```sh
npm ci
npm run build --workspace @foodresq/web
npm run preview --workspace @foodresq/web
```

The standalone preview shows fictional donation cards with no database or API keys. Open **Discover food**, search listings by name or handling note, filter by food category, and expand **Donation details**.

## Run with the local API

Copy `.env.example` to `.env` and run MongoDB locally, or use `docker compose up mongo`. Run `npm run dev` from the repository root. The web app runs on port 5173, the API on port 4000, and the optional AI helper on port 8000 when started with Docker Compose. Use `npm run build` and `npm test` for verification.

The API includes geospatial searches, explainable receiver ranking, a conditional reservation step, and Socket.IO notifications. See [API routes](docs/API.md) and [architecture](docs/ARCHITECTURE.md).

The API is a local prototype. Donation and request write routes do not yet have authentication. Publish only the read-only sample frontend. Listings rely on donor-provided handling information and do not certify food safety.

The hosted demo links to optional accounts. See the [portfolio account setup](https://github.com/alanjoyes7/alanjoyes7#optional-portfolio-accounts) to activate email/password authentication with Firebase Spark. The public demo remains available and does not share or sync its sample data with the account page.
