# AIPEU Accounts

Income and expense book for AIPEU Postman & MTS, Srikalahasti.
React + Vite, Supabase (database and sign-in), hosted on Vercel.

- `src/new` – current design; `src/old` – previous design, kept while people switch over
- `src/lib/book.ts` – all balance calculations, covered by `book.test.ts`
- `supabase/migrations` – database changes, in order

```bash
npm ci
npm run dev     # needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run lint && npm test && npm run build
```

Never commit backups, exports or `.env` files.
