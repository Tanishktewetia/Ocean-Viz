# Ocean-Viz deployment plan

## Recommended architecture

- **Frontend:** Vercel, using the `frontend` directory as the project root.
- **Backend:** Render Web Service, using `backend` as the root directory.
- **Data:** Keep `backend/cache` ephemeral. The service refetches missing Copernicus tiles; use a persistent disk or object storage if warm-cache persistence is required.

## Deploy the backend on Render

1. Push this repository to GitHub.
2. In Render, create a **Blueprint** from the repository. Render will read `render.yaml`.
3. Add `CMEMS_USERNAME` and `CMEMS_PASSWORD` in the Render dashboard.
4. Confirm the service health endpoint returns `{"status":"ok"}` or the expanded health response at `/health`.
5. Copy the backend URL, for example `https://ocean-viz-api.onrender.com`.

## Deploy the frontend on Vercel

1. Import the repository into Vercel.
2. Set the Vercel project root to `frontend`.
3. Keep the detected framework as **Vite**.
4. Add this environment variable for Production and Preview:

   `VITE_API_BASE_URL=https://ocean-viz-api.onrender.com`

5. Deploy. The Vercel SPA rewrite in `frontend/vercel.json` keeps client-side routes working.

## Local development

```bash
# backend
cd backend
python -m uvicorn main:app --reload --port 8001

# frontend
cd frontend
npm ci
npm run dev
```

The frontend defaults to `/api` locally, and Vite proxies that path to `localhost:8001`. In production, `VITE_API_BASE_URL` points directly to Render.

## Production checklist

- Verify `/health`, `/regions`, and `/dataset` from the deployed frontend.
- Confirm Render CORS permits the Vercel domain if CORS is later restricted from `*`.
- Do not commit `backend/.env`, Copernicus credentials, or generated cache files.
- Consider a Render persistent disk or external cache before serving many users.