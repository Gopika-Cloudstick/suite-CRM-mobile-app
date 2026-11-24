# Urban Club Mobile

Expo SDK 58 (React Native, TypeScript strict, Expo Router) app for iOS and Android. Demo build: all data comes from `src/modules/*/demo`, there is no network layer.

The approved design is `../mobile-design/index.html`. Do not edit it to match the app.

```
npm install
npm start          # then press a (Android) or i (iOS), or scan the QR with Expo Go
npm run typecheck
npm run lint
npm run build      # typecheck, then a production bundle export
```

Layout: `src/app` holds one-line route shells, real screens live in `src/modules/<feature>/pages`, tokens in `src/common/theme/tokens.ts` mirror `:root` in the design.
