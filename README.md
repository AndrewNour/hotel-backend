# Aurelia Luxury Resort — Backend (Standalone)

Decoupled Node.js + Express + MongoDB + Socket.io backend ready for independent deployment on **Render**, **Railway**, **Vercel**, or a **VPS**.

## Environment Variables (`.env`)
```env
PORT=5001
MONGO_URI=mongodb+srv://<user>:<password>@cluster0.hdswe6c.mongodb.net/grand_horizon_hotel?retryWrites=true&w=majority
JWT_SECRET=your_secret_key
CLIENT_URL=https://your-frontend.vercel.app
NODE_ENV=production
```

## Scripts
- `npm run dev` — Development mode with `nodemon`
- `npm start` — Production start (`node server.js`)
- `npm run seed` — Seed initial Admin (`admin` / `123456`), guest (`andrew` / `123456`), suites, reviews, bookings & financial transactions
