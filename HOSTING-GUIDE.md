# THE RAYA — Production Hosting & cPanel Operations Guide

## 1. Hosting Environment Overview
- **Supported Hosting Targets**:
  - **Hostinger Node.js Web App / VPS / Cloud**: Select **Node.js 22+** in hPanel (`Build command`: `npm run build`, `Start command`: `npm start` running `node server.ts`). `.npmrc` (`legacy-peer-deps=true`, `engine-strict=false`) and `engines.node >= 22.0.0` are included so `npm install` succeeds cleanly.
  - **Hostinger Shared / cPanel Hosting (PHP 8.2+ & MySQL 8.0+ / MariaDB 10.6+)**: Run `npm run build`, then upload the contents of `dist/` + `/php-cpanel/` into `public_html/`.
- **SSL Requirement**: Enforce HTTPS across all public, `/admin`, and `/install` endpoints.

## 2. File & Folder Structure
```
/                     # Root application & Vite frontend source
├─ server.ts          # Express + Vite/dist server (port 3000)
├─ server/            # SQLite migrations, seed, RBAC auth, REST routes
├─ src/               # React 19 + TypeScript + Tailwind v4 UI
├─ data/              # Runtime SQLite DB (theraya.db) & install.lock (gitignored)
├─ uploads/           # Uploaded product images, scans, and PDFs (gitignored)
└─ php-cpanel/        # Drop-in Apache .htaccess + PHP 8.2 REST API & MySQL installer
```

## 3. Domain & Subdomain Setup
1. Point your primary domain (`theraya.pk`) A-record to your hosting IP.
2. In cPanel **Domains** / **Force HTTPS Redirect**, enable AutoSSL / Let's Encrypt.
3. Ensure `www` redirects consistently to your canonical non-www (or vice versa) URL so `/sitemap.xml` canonical URLs match.

## 4. Database Setup in cPanel
1. Open **MySQL Databases** in cPanel.
2. Create database `username_theraya` and user `username_rayaadmin` with a 16+ character password.
3. Assign **All Privileges** to the user on the database.
4. Enter these exact credentials in Step 3 of `https://yourdomain.com/install`.

## 5. File Upload & Permissions
- Directories (`public_html/`, `uploads/`, `data/`): **`755`**
- Standard files (`.htaccess`, `index.php`, `config.php`): **`644`** (never `777`)
- Notice `/php-cpanel/.htaccess` blocks HTTP access to `config.php`, `install.lock`, `migrations/`, and blocks `.php` execution inside `/uploads/`.

## 6. Environment & Config Protection
- Store API secrets (`GEMINI_API_KEY`, `SMTP_PASS`, `ADMIN_INITIAL_PASSWORD`) strictly in server environment variables or cPanel's protected server config (`config.php`), never in `VITE_*` client variables.
- SMTP passwords saved inside `/admin` → **Site & SMTP** are masked (`••••••••`) on read and excluded from public bootstrap JSON and JSON backups.

## 7. Running the Installation Wizard
- Visit `/install` on first deployment.
- Complete all 7 steps through **Finish**.
- Verify `install.lock` exists so `/install` rejects unauthenticated re-runs.

## 8. Post-Installation Security Hardening
1. Sign in to `/admin` immediately and confirm only authorized team members exist under **Users & Roles**.
2. Review **Security & Backups** activity logs after go-live.
3. Upload genuine company ISO/HALAL/HACCP PDFs under **Certifications** (no placeholder certificates are published until verified files are uploaded).

## 9. SMTP Email Configuration
- In `/admin` → **Site & SMTP**, enter your domain's SMTP Host (e.g. `mail.theraya.pk` or `smtp.hostinger.com`), Port (`587` STARTTLS or `465` SSL), Username, and Password.
- Test inquiry creation on `/quote` and quotation dispatch in `/admin` → **Quotations & PDF**.

## 10. Media Upload & Backup Strategy
- Back up `/data/theraya.db` (or MySQL dump in cPanel **Backup**) and `/uploads/` weekly.
- Use `/admin` → **Security & Backups** → **Download Full JSON Backup** before major CMS or catalog updates.

## 11. Updating the Platform Without Losing Data
1. Run `npm run build` locally.
2. Upload updated `dist/` files (excluding `/uploads/`, `/data/`, `config.php`, and `install.lock`).
3. New SQL migrations in `server/migrations/` run idempotently on Node server startup without overwriting existing inquiries, quotations, or uploaded media.

## 12. Common Hosting Troubleshooting
| Symptom | Root Cause | Resolution |
|---|---|---|
| `404 Not Found` on `/products` or `/admin` after refresh | Missing SPA rewrite rule | Verify `.htaccess` is present in `public_html/` and `mod_rewrite` is enabled |
| `/install` says `403 Locked` | `install.lock` already created | Unlock via Admin Security tab or delete `install.lock` when intentionally re-installing |
| Database test fails in cPanel | Missing user privilege or wrong host | Use `localhost` (not external IP) and confirm user is linked to the DB with All Privileges |
| File upload rejected | Unsupported MIME type or >10 MB | Upload JPG, PNG, WebP, or PDF files under 10 MB |
