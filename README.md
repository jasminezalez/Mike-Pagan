# Mike-Pagan: property leads starter

```
npm install
npm run data          # pulls LA County parcels within 30 mi of Downey into public/data/
npm run dev           # foreclosure / investor app
VITE_DATASET=land npm run dev   # land app
```

Vercel: import the repo (framework: Vite). Make two projects; set VITE_DATASET=land on the second.
Commit public/data/*.json after `npm run data` so the deploy includes it.

Notes
- These are parcel records, NOT foreclosure notices. Notices are the next data source to add.
- LA parcel data has no owner names or phones.
- LA County only. Orange and other counties within 30 miles still need adding.
- Anything deployed this way is public to anyone with the link unless you turn on access protection.
- Vercel Hobby is for non-commercial use.

## Password and phone numbers (Vercel environment variables)
- `APP_PASSWORD`: required. Log in with username `team`. Without it the site is blocked.
- `TRACERFY_API_KEY` and `PHONE_LIMIT`: optional phone lookup during each build. Every redeploy spends credits again.
- Never commit data files that contain phone numbers. This repo is public.
