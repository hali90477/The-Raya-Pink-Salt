# THE RAYA — Platform Installation Guide

This platform supports two production deployment architectures:
1. **Node.js 22+ Full-Stack Application** (Live Preview / VPS / Cloud Run / cPanel Node.js App) powered by `server.ts` + `node:sqlite`.
2. **cPanel Shared Hosting (Apache + PHP 8.2+ + MySQL 8.0+)** powered by the compiled `dist/` frontend plus `/php-cpanel/`.

---

## Option A: Running Locally or on a Node.js Server

### 1. System Requirements
- **Node.js**: `v22.0.0` or higher (includes built-in `node:sqlite`)
- **Disk Space**: 500 MB free for dependencies, SQLite database (`/data/theraya.db`), and media uploads (`/uploads/`)

### 2. Install & Build
```bash
npm install
npm run build
```

### 3. Start Server
- **Development**: `npm run dev`
- **Production**: `npm run start` (serves compiled `dist/` + API on port `3000`, or `process.env.PORT`)

### 4. First-Run WordPress-Style Installation Wizard
1. Navigate to `http://localhost:3000/install` (or `https://yourdomain.com/install`).
2. Follow the **7-step wizard**:
   - **Step 1**: Welcome & Pre-flight checklist
   - **Step 2**: Server Requirements Check
   - **Step 3**: Database Configuration & Connection Test
   - **Step 4**: Website Brand, Export Contact Email & Default SEO
   - **Step 5**: Super Admin Account Creation (enforces strong password rules)
   - **Step 6**: Automated Schema Migration, Initial Seed & Lock Creation (`/data/install.lock`)
   - **Step 7**: Completion screen with direct links to `/` and `/admin`

---

## Option B: Deploying to cPanel Shared Hosting (PHP 8.2+ & MySQL 8)

1. Run `npm run build` locally to generate the static bundle inside `dist/`.
2. In cPanel **MySQL Databases**, create a database (e.g., `cpaneluser_theraya`), a database user, and grant **ALL PRIVILEGES**.
3. Upload the contents of `dist/` to `public_html/`.
4. Upload the contents of `/php-cpanel/` (`.htaccess`, `api/`, `install/`, `migrations/`) into `public_html/`.
5. Create an empty `public_html/uploads/` directory with permissions `755`.
6. Open `https://yourdomain.com/install` in your browser and complete the PHP setup wizard:
   - Verifies PHP 8.1+ and `pdo_mysql`, `mbstring`, `fileinfo`
   - Tests MySQL PDO connection
   - Executes `migrations/001_mysql_schema.sql`
   - Writes `config.php` and locks setup via `install.lock`

---

## Security & Re-Installation Notes
- Once `install.lock` exists, `/install` returns a locked security notice (`HTTP 403`) so nobody can overwrite your database or admin account.
- To re-run the installer on Node.js, log into `/admin` → **Security & Backups** → click **Unlock Setup Wizard** (or delete `/data/install.lock` / `public_html/install.lock` on the server).
- Never commit `.env`, `config.php`, `/data/theraya.db`, or `/uploads/` to public repositories.
