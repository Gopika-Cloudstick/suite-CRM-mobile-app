# Urban Club Mobile

Expo SDK 58 (React Native, TypeScript strict, Expo Router) app for iOS and Android. The app signs in with the Urban Club backend (Go API) and loads its data from it. Set `EXPO_PUBLIC_API_URL` in `mobile/.env` (see `mobile/.env.example`). Customers, inventory, bookings, hand-over, invoices and payments are read from and written to the server; Enquiries, Sales, Expenses, Stock transfers, Reminders and Reports still show local demo data.

The approved design is `../mobile-design/index.html`. Do not edit it to match the app.

```
npm install
npm start          # then press a (Android) or i (iOS), or scan the QR with Expo Go
npm run typecheck
npm run lint
npm run build      # typecheck, then a production bundle export
```

Layout: `src/app` holds one-line route shells, real screens live in `src/modules/<feature>/pages`, tokens in `src/common/theme/tokens.ts` mirror `:root` in the design.
