<?php
/**
 * THE RAYA International Export Platform — PHP 8.2+ / MySQL 8 REST API Router for cPanel
 * Serves compiled Vite SPA routes under /api/*, /sitemap.xml, and /robots.txt.
 */
declare(strict_types=1);

$rootDir = dirname(__DIR__);
$configFile = $rootDir . '/config.php';

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (isset($_GET['route'])) {
    $uriPath = (string) $_GET['route'];
}

if ($uriPath === '/robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    echo "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /install\nDisallow: /api/\nSitemap: {$scheme}://{$host}/sitemap.xml\n";
    exit;
}

if (!file_exists($configFile)) {
    header('Content-Type: application/json; charset=utf-8');
    if ($uriPath === '/api/public/bootstrap') {
        echo json_encode(['installed' => false, 'maintenanceMode' => false, 'settings' => [], 'navigation' => [], 'categories' => [], 'products' => [], 'certifications' => [], 'testimonials' => [], 'destinations' => [], 'packagingOptions' => [], 'blogPosts' => [], 'homeSections' => [], 'designTokens' => []]);
        exit;
    }
    http_response_code(503);
    echo json_encode(['error' => 'Platform not configured yet. Please visit /install to complete setup.']);
    exit;
}

$cfg = require $configFile;
$dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['db_host'], (int) ($cfg['db_port'] ?? 3306), $cfg['db_name']);
$pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

if ($uriPath === '/sitemap.xml') {
    header('Content-Type: application/xml; charset=utf-8');
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $base = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
    $urls = ['/', '/about', '/products', '/why-pink-salt', '/export', '/packaging', '/quality', '/resources', '/contact', '/quote', '/faq'];
    foreach ($pdo->query('SELECT slug FROM products WHERE is_published = 1') as $row) {
        $urls[] = '/products/' . $row['slug'];
    }
    foreach ($pdo->query("SELECT slug FROM blog_posts WHERE status = 'published'") as $row) {
        $urls[] = '/resources/' . $row['slug'];
    }
    echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
    foreach ($urls as $u) {
        echo '  <url><loc>' . htmlspecialchars($base . $u, ENT_XML1) . "</loc></url>\n";
    }
    echo "</urlset>";
    exit;
}

header('Content-Type: application/json; charset=utf-8');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body = json_decode((string) file_get_contents('php://input'), true) ?: [];

function authUser(PDO $pdo): ?array {
    $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!str_starts_with($hdr, 'Bearer ')) return null;
    $hash = hash('sha256', trim(substr($hdr, 7)));
    $stmt = $pdo->prepare('SELECT u.id, u.full_name, u.email, r.slug AS role_slug, r.name AS role_name FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id JOIN roles r ON r.id = u.role_id WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.is_active = 1');
    $stmt->execute([$hash]);
    return $stmt->fetch() ?: null;
}

// Public bootstrap
if ($uriPath === '/api/public/bootstrap' && $method === 'GET') {
    $settingsRows = $pdo->query('SELECT setting_key, setting_value FROM website_settings WHERE is_secret = 0')->fetchAll();
    $settings = [];
    foreach ($settingsRows as $r) {
        $settings[$r['setting_key']] = $r['setting_value'];
    }
    $designRaw = $pdo->query("SELECT settings_json FROM design_settings WHERE mode = 'published' ORDER BY id DESC LIMIT 1")->fetchColumn();
    echo json_encode([
        'installed' => file_exists($rootDir . '/install.lock'),
        'maintenanceMode' => ($settings['maintenance_mode'] ?? '0') === '1',
        'settings' => $settings,
        'navigation' => $pdo->query("SELECT * FROM navigation_menus WHERE location = 'header' AND is_active = 1 ORDER BY sort_order ASC")->fetchAll(),
        'categories' => $pdo->query('SELECT * FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC')->fetchAll(),
        'products' => $pdo->query('SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.is_published = 1 ORDER BY p.sort_order ASC')->fetchAll(),
        'certifications' => $pdo->query('SELECT * FROM certifications WHERE is_published = 1 ORDER BY id DESC')->fetchAll(),
        'testimonials' => $pdo->query('SELECT * FROM testimonials WHERE is_published = 1 ORDER BY sort_order ASC')->fetchAll(),
        'destinations' => $pdo->query('SELECT * FROM export_destinations WHERE is_active = 1 ORDER BY id ASC')->fetchAll(),
        'packagingOptions' => $pdo->query('SELECT * FROM packaging_options WHERE is_active = 1 ORDER BY id ASC')->fetchAll(),
        'blogPosts' => $pdo->query("SELECT b.*, c.name AS category_name FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id WHERE b.status = 'published' ORDER BY b.published_at DESC")->fetchAll(),
        'homeSections' => $pdo->query("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 0 AND is_enabled = 1 ORDER BY sort_order ASC")->fetchAll(),
        'designTokens' => $designRaw ? json_decode((string) $designRaw, true) : new stdClass(),
    ]);
    exit;
}

// Health Check
if ($uriPath === '/api/health' && $method === 'GET') {
    echo json_encode(['ok' => true, 'runtime' => 'php']);
    exit;
}

// Public Product Detail
if (preg_match('#^/api/public/products/([a-zA-Z0-9_-]+)$#', $uriPath, $m) && $method === 'GET') {
    $stmt = $pdo->prepare('SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.slug = ? AND p.is_published = 1 LIMIT 1');
    $stmt->execute([$m[1]]);
    $product = $stmt->fetch();
    if (!$product) {
        http_response_code(404);
        echo json_encode(['error' => 'Product not found.']);
        exit;
    }
    $pdo->prepare('UPDATE products SET view_count = view_count + 1 WHERE id = ?')->execute([$product['id']]);
    $imgs = $pdo->prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC');
    $imgs->execute([$product['id']]);
    $specs = $pdo->prepare('SELECT * FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC');
    $specs->execute([$product['id']]);
    $docs = $pdo->prepare('SELECT * FROM product_documents WHERE product_id = ? ORDER BY id DESC');
    $docs->execute([$product['id']]);
    echo json_encode([
        'product' => $product,
        'images' => $imgs->fetchAll(),
        'specifications' => $specs->fetchAll(),
        'documents' => $docs->fetchAll(),
    ]);
    exit;
}

// Public Blog Detail
if (preg_match('#^/api/public/blog/([a-zA-Z0-9_-]+)$#', $uriPath, $m) && $method === 'GET') {
    $stmt = $pdo->prepare("SELECT b.*, c.name AS category_name FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id WHERE b.slug = ? AND b.status = 'published' LIMIT 1");
    $stmt->execute([$m[1]]);
    $post = $stmt->fetch();
    if (!$post) {
        http_response_code(404);
        echo json_encode(['error' => 'Article not found.']);
        exit;
    }
    echo json_encode(['post' => $post]);
    exit;
}

// Public Dynamic CMS Page
if (preg_match('#^/api/public/pages/([a-zA-Z0-9_-]+)$#', $uriPath, $m) && $method === 'GET') {
    $stmt = $pdo->prepare("SELECT * FROM page_content WHERE page_slug = ? AND status = 'published' LIMIT 1");
    $stmt->execute([$m[1]]);
    $page = $stmt->fetch();
    if (!$page) {
        http_response_code(404);
        echo json_encode(['error' => 'Page not found.']);
        exit;
    }
    echo json_encode(['page' => $page]);
    exit;
}

// Public Newsletter Subscription
if ($uriPath === '/api/public/newsletter' && $method === 'POST') {
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Please enter a valid email address.']);
        exit;
    }
    $stmt = $pdo->prepare("INSERT INTO newsletter_subscribers (email, name, company, source_page, status) VALUES (?, ?, ?, ?, 'subscribed') ON DUPLICATE KEY UPDATE status = 'subscribed'");
    $stmt->execute([
        $email,
        trim((string) ($body['name'] ?? '')),
        trim((string) ($body['company'] ?? '')),
        trim((string) ($body['sourcePage'] ?? $body['source_page'] ?? '/')),
    ]);
    http_response_code(201);
    echo json_encode(['message' => 'Subscribed to THE RAYA trade updates.']);
    exit;
}

// Public Quote & Contact Inquiry Submission
if (($uriPath === '/api/public/quote' || $uriPath === '/api/public/contact') && $method === 'POST') {
    $fullName = trim((string) ($body['fullName'] ?? $body['full_name'] ?? ''));
    $email = trim((string) ($body['businessEmail'] ?? $body['business_email'] ?? ''));
    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid full name and business email are required.']);
        exit;
    }
    $ref = 'RAYA-INQ-' . date('Ymd') . '-' . random_int(1000, 9999);
    $stmt = $pdo->prepare('INSERT INTO inquiries (reference_code, full_name, company_name, business_email, phone_whatsapp, country, product_name, product_grade, quantity_required, packaging_requirements, private_label_required, shipping_destination, additional_message, inquiry_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([
        $ref,
        $fullName,
        trim((string) ($body['companyName'] ?? $body['company_name'] ?? '')),
        $email,
        trim((string) ($body['phoneWhatsapp'] ?? $body['phone_whatsapp'] ?? '')),
        trim((string) ($body['country'] ?? '')),
        trim((string) ($body['productRequired'] ?? $body['productName'] ?? $body['product_name'] ?? '')),
        trim((string) ($body['productGrade'] ?? $body['product_grade'] ?? '')),
        trim((string) ($body['quantityRequired'] ?? $body['quantity_required'] ?? '')),
        trim((string) ($body['packagingRequirements'] ?? $body['packaging_requirements'] ?? '')),
        !empty($body['privateLabelRequired'] ?? $body['private_label_required'] ?? false) ? 1 : 0,
        trim((string) ($body['shippingDestination'] ?? $body['shipping_destination'] ?? '')),
        trim((string) ($body['additionalMessage'] ?? $body['additional_message'] ?? '')),
        $uriPath === '/api/public/contact' ? 'contact' : 'quote',
    ]);
    http_response_code(201);
    echo json_encode(['referenceCode' => $ref, 'message' => 'Your inquiry has been registered with THE RAYA Export Desk.']);
    exit;
}

// Auth Status & Login
if ($uriPath === '/api/auth/status' && $method === 'GET') {
    $count = (int) $pdo->query('SELECT COUNT(*) FROM admin_users')->fetchColumn();
    echo json_encode(['needsSetup' => $count === 0, 'installed' => file_exists($rootDir . '/install.lock'), 'user' => authUser($pdo)]);
    exit;
}

if ($uriPath === '/api/auth/login' && $method === 'POST') {
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $pass = (string) ($body['password'] ?? '');
    $stmt = $pdo->prepare('SELECT u.*, r.slug AS role_slug, r.name AS role_name FROM admin_users u JOIN roles r ON r.id = u.role_id WHERE u.email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !$user['is_active'] || !password_verify($pass, $user['password_hash'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid email or password.']);
        exit;
    }
    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO admin_sessions (user_id, token_hash, ip_address, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 12 HOUR))')
        ->execute([$user['id'], hash('sha256', $token), $_SERVER['REMOTE_ADDR'] ?? '']);
    echo json_encode([
        'token' => $token,
        'user' => [
            'id' => (int) $user['id'],
            'fullName' => $user['full_name'],
            'email' => $user['email'],
            'roleSlug' => $user['role_slug'],
            'roleName' => $user['role_name'],
            'permissions' => ['*'],
        ],
    ]);
    exit;
}

// Protected Admin Dashboard Endpoints
if (str_starts_with($uriPath, '/api/admin/')) {
    $admin = authUser($pdo);
    if (!$admin) {
        http_response_code(401);
        echo json_encode(['error' => 'Authentication required.']);
        exit;
    }
    if ($uriPath === '/api/admin/dashboard') {
        echo json_encode([
            'stats' => [
                'totalProducts' => (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn(),
                'totalInquiries' => (int) $pdo->query('SELECT COUNT(*) FROM inquiries WHERE is_archived = 0')->fetchColumn(),
                'newInquiries' => (int) $pdo->query("SELECT COUNT(*) FROM inquiries WHERE status = 'New' AND is_archived = 0")->fetchColumn(),
                'pendingQuotes' => (int) $pdo->query("SELECT COUNT(*) FROM quotations WHERE status IN ('Draft','Sent','Revised')")->fetchColumn(),
                'publishedArticles' => (int) $pdo->query("SELECT COUNT(*) FROM blog_posts WHERE status = 'published'")->fetchColumn(),
                'newsletterSubscribers' => (int) $pdo->query("SELECT COUNT(*) FROM newsletter_subscribers WHERE status = 'subscribed'")->fetchColumn(),
            ],
            'recentInquiries' => $pdo->query('SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC LIMIT 6')->fetchAll(),
            'recentActivity' => $pdo->query('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 10')->fetchAll(),
            'productPerformance' => $pdo->query('SELECT id, name, slug, view_count, quote_count, is_published FROM products ORDER BY quote_count DESC LIMIT 6')->fetchAll(),
        ]);
        exit;
    }
    if ($uriPath === '/api/admin/inquiries') {
        echo json_encode([
            'inquiries' => $pdo->query('SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC')->fetchAll(),
            'team' => $pdo->query('SELECT id, full_name, email FROM admin_users WHERE is_active = 1')->fetchAll(),
        ]);
        exit;
    }
    if ($uriPath === '/api/admin/products') {
        echo json_encode([
            'products' => $pdo->query('SELECT p.*, c.name AS category_name FROM products p LEFT JOIN product_categories c ON c.id = p.category_id ORDER BY p.sort_order ASC')->fetchAll(),
            'categories' => $pdo->query('SELECT * FROM product_categories ORDER BY sort_order ASC')->fetchAll(),
        ]);
        exit;
    }
}

http_response_code(404);
echo json_encode(['error' => 'Endpoint not found.']);
