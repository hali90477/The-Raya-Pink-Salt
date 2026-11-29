<?php
/**
 * THE RAYA International Export Platform — cPanel WordPress-Style Installation Wizard
 * PHP 8.2+ & MySQL 8.0+ / MariaDB 10.6+
 */
declare(strict_types=1);

$rootDir = dirname(__DIR__);
$lockFile = $rootDir . '/install.lock';
$configFile = $rootDir . '/config.php';
$schemaFile = $rootDir . '/migrations/001_mysql_schema.sql';

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

if (file_exists($lockFile)) {
    http_response_code(403);
    ?>
    <!doctype html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <title>Installer Locked — THE RAYA</title>
      <style>
        body { font-family: system-ui, sans-serif; background: #FAF2F1; color: #292426; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:1rem; }
        .card { background:#fff; border:1px solid #EAD9D6; border-radius:16px; max-width:520px; padding:2rem; text-align:center; }
        a.btn { display:inline-block; margin-top:1rem; padding:0.75rem 1.25rem; background:#6E202A; color:#fff; border-radius:8px; text-decoration:none; font-weight:600; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1 style="color:#6E202A;margin-top:0;">Installation Complete &amp; Locked</h1>
        <p>THE RAYA platform is already installed and locked via <code>install.lock</code>.</p>
        <p style="font-size:0.875rem;color:#777174;">To re-run installation, remove <code>install.lock</code> via cPanel File Manager first.</p>
        <a class="btn" href="/admin">Open Admin Dashboard</a>
        <a class="btn" style="background:#292426;margin-left:0.5rem;" href="/">Visit Website</a>
      </div>
    </body>
    </html>
    <?php
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_GET['action'])) {
    header('Content-Type: application/json; charset=utf-8');
    $input = json_decode((string) file_get_contents('php://input'), true) ?: [];
    $action = (string) $_GET['action'];

    if ($action === 'check') {
        $checks = [
            ['key' => 'php', 'label' => 'PHP 8.1+ Runtime', 'passed' => version_compare(PHP_VERSION, '8.1.0', '>='), 'detail' => 'PHP ' . PHP_VERSION],
            ['key' => 'pdo_mysql', 'label' => 'PDO MySQL Extension', 'passed' => extension_loaded('pdo_mysql'), 'detail' => extension_loaded('pdo_mysql') ? 'Loaded' : 'Missing pdo_mysql'],
            ['key' => 'mbstring', 'label' => 'Multibyte String (mbstring)', 'passed' => extension_loaded('mbstring'), 'detail' => extension_loaded('mbstring') ? 'Loaded' : 'Missing mbstring'],
            ['key' => 'fileinfo', 'label' => 'Fileinfo MIME Validation', 'passed' => extension_loaded('fileinfo'), 'detail' => extension_loaded('fileinfo') ? 'Loaded' : 'Missing fileinfo'],
            ['key' => 'writable', 'label' => 'Root & Uploads Writable', 'passed' => is_writable($rootDir), 'detail' => is_writable($rootDir) ? 'Writable' : 'Set folder permissions to 755'],
        ];
        $allPassed = !in_array(false, array_column($checks, 'passed'), true);
        echo json_encode(['allPassed' => $allPassed, 'checks' => $checks]);
        exit;
    }

    if ($action === 'test_db') {
        $host = trim((string) ($input['dbHost'] ?? 'localhost'));
        $port = (int) ($input['dbPort'] ?? 3306);
        $name = trim((string) ($input['dbName'] ?? ''));
        $user = trim((string) ($input['dbUser'] ?? ''));
        $pass = (string) ($input['dbPass'] ?? '');
        try {
            $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
            new PDO($dsn, $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            echo json_encode(['ok' => true, 'message' => 'Connected to MySQL database successfully.']);
        } catch (Throwable $e) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Database connection failed: ' . $e->getMessage()]);
        }
        exit;
    }

    if ($action === 'run') {
        $host = trim((string) ($input['dbHost'] ?? 'localhost'));
        $port = (int) ($input['dbPort'] ?? 3306);
        $name = trim((string) ($input['dbName'] ?? ''));
        $user = trim((string) ($input['dbUser'] ?? ''));
        $pass = (string) ($input['dbPass'] ?? '');
        $siteName = trim((string) ($input['siteName'] ?? 'THE RAYA'));
        $siteUrl = trim((string) ($input['siteUrl'] ?? ''));
        $contactEmail = trim((string) ($input['contactEmail'] ?? 'export@theraya.pk'));
        $adminName = trim((string) ($input['adminName'] ?? ''));
        $adminEmail = strtolower(trim((string) ($input['adminEmail'] ?? '')));
        $adminPassword = (string) ($input['adminPassword'] ?? '');

        if (strlen($adminName) < 2 || !filter_var($adminEmail, FILTER_VALIDATE_EMAIL) || strlen($adminPassword) < 8) {
            http_response_code(400);
            echo json_encode(['error' => 'Provide valid administrator name, email, and 8+ character password.']);
            exit;
        }

        try {
            $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
            $pdo = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);

            if (!file_exists($schemaFile)) {
                throw new RuntimeException('Schema file migrations/001_mysql_schema.sql missing.');
            }
            $sqlRaw = (string) file_get_contents($schemaFile);
            $sqlLines = preg_replace('/^\s*--.*$/m', '', $sqlRaw) ?? $sqlRaw;
            $statements = array_filter(array_map('trim', explode(";\n", str_replace("\r\n", "\n", $sqlLines))));
            foreach ($statements as $stmtSql) {
                if ($stmtSql !== '') {
                    $pdo->exec($stmtSql);
                }
            }

            // Seed Roles & Permissions
            $pdo->exec("INSERT IGNORE INTO roles (slug, name, description) VALUES
              ('super_admin','Super Admin','Full unrestricted platform control'),
              ('content_editor','Content Editor','Manage CMS pages, products, blog, and media'),
              ('sales_manager','Sales Manager','Manage B2B inquiries, quotations, and export logistics'),
              ('viewer','Viewer','Read-only reporting access')");

            $roleId = (int) $pdo->query("SELECT id FROM roles WHERE slug = 'super_admin' LIMIT 1")->fetchColumn();
            $stmtUser = $pdo->prepare('INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), password_hash = VALUES(password_hash), role_id = VALUES(role_id)');
            $stmtUser->execute([$adminName, $adminEmail, password_hash($adminPassword, PASSWORD_DEFAULT), $roleId]);

            $stmtSet = $pdo->prepare('INSERT INTO website_settings (setting_key, setting_value, setting_group) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
            foreach ([
                ['site_name', $siteName, 'general'],
                ['site_url', $siteUrl, 'general'],
                ['contact_email', $contactEmail, 'contact'],
            ] as $row) {
                $stmtSet->execute($row);
            }

            if (!is_dir($rootDir . '/uploads')) {
                mkdir($rootDir . '/uploads', 0755, true);
            }

            $cfgContent = "<?php\nreturn " . var_export([
                'db_host' => $host,
                'db_port' => $port,
                'db_name' => $name,
                'db_user' => $user,
                'db_pass' => $pass,
                'site_url' => $siteUrl,
            ], true) . ";\n";
            file_put_contents($configFile, $cfgContent, LOCK_EX);
            file_put_contents($lockFile, json_encode(['installed_at' => gmdate('c'), 'admin_email' => $adminEmail]), LOCK_EX);

            echo json_encode(['ok' => true, 'message' => 'THE RAYA installed and locked successfully.']);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
        exit;
    }
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>THE RAYA — Hosting Installation Wizard</title>
  <style>
    body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; background:#FAF2F1; color:#292426; margin:0; padding:2rem 1rem; }
    .container { max-width:760px; margin:0 auto; background:#fff; border:1px solid #EAD9D6; border-radius:16px; padding:2rem; }
    h1 { font-family: Georgia, serif; color:#6E202A; margin-top:0; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
    label { display:block; font-size:0.75rem; font-weight:600; margin-bottom:0.25rem; text-transform:uppercase; }
    input { width:100%; box-sizing:border-box; padding:0.6rem 0.75rem; border:1px solid #EAD9D6; border-radius:8px; margin-bottom:0.75rem; }
    button { background:#6E202A; color:#fff; border:none; border-radius:8px; padding:0.75rem 1.25rem; font-weight:600; cursor:pointer; }
    button.sec { background:#fff; color:#292426; border:1px solid #EAD9D6; }
    .box { background:#FAF2F1; border:1px solid #EAD9D6; border-radius:10px; padding:1rem; margin:1rem 0; font-size:0.875rem; }
    @media (max-width:640px) { .grid { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <div class="container">
    <h1>THE RAYA — cPanel Setup Wizard</h1>
    <p>Follow the steps below to verify PHP 8.2+ &amp; MySQL 8, initialize the database schema, and create your Super Admin account.</p>

    <div id="stepCheck" class="box">Checking server requirements...</div>

    <form id="installForm" onsubmit="runInstall(event)">
      <div class="grid">
        <div>
          <label>MySQL Host</label><input id="dbHost" value="localhost" required />
          <label>MySQL Database Name</label><input id="dbName" placeholder="cpaneluser_theraya" required />
          <label>MySQL Username</label><input id="dbUser" placeholder="cpaneluser_dbadmin" required />
          <label>MySQL Password</label><input id="dbPass" type="password" />
        </div>
        <div>
          <label>Brand / Website Name</label><input id="siteName" value="THE RAYA" required />
          <label>Site URL</label><input id="siteUrl" placeholder="https://theraya.pk" required />
          <label>Super Admin Full Name</label><input id="adminName" required />
          <label>Super Admin Email</label><input id="adminEmail" type="email" required />
          <label>Super Admin Password (8+ chars)</label><input id="adminPassword" type="password" required />
        </div>
      </div>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
        <button type="button" class="sec" onclick="testDb()">Test MySQL Connection</button>
        <button type="submit">Run Installation &amp; Lock Installer</button>
      </div>
      <div id="statusMsg" class="box" style="display:none;"></div>
    </form>
  </div>
  <script>
    fetch('?action=check', { method: 'POST', body: '{}' }).then(r => r.json()).then(d => {
      document.getElementById('stepCheck').innerHTML = d.checks.map(c =>
        `<div><strong>${c.passed ? '[PASS]' : '[FAIL]'}</strong> ${c.label} — ${c.detail}</div>`
      ).join('');
    });
    function getPayload() {
      return ['dbHost','dbName','dbUser','dbPass','siteName','siteUrl','adminName','adminEmail','adminPassword']
        .reduce((acc, id) => ({ ...acc, [id]: document.getElementById(id).value }), {});
    }
    async function testDb() {
      const res = await fetch('?action=test_db', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(getPayload()) });
      const j = await res.json();
      const box = document.getElementById('statusMsg');
      box.style.display = 'block';
      box.textContent = j.message || j.error;
    }
    async function runInstall(e) {
      e.preventDefault();
      const res = await fetch('?action=run', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(getPayload()) });
      const j = await res.json();
      const box = document.getElementById('statusMsg');
      box.style.display = 'block';
      box.innerHTML = j.ok ? `<strong>Success!</strong> ${j.message} <a href="/admin">Sign in to Admin</a>` : (j.error || 'Installation failed');
    }
  </script>
</body>
</html>
