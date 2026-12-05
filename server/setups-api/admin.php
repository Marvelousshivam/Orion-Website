<?php
/*
 * admin.php → a small moderation page: approve or reject waiting setups, take live ones down.
 * Sign in with the password whose hash is in config.php.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

session_set_cookie_params(['httponly' => true, 'secure' => !empty($_SERVER['HTTPS']), 'samesite' => 'Strict']);
session_start();
header('X-Frame-Options: DENY');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'");

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
$csrf = $_SESSION['csrf'];
$authed = !empty($_SESSION['admin']);
$msg = '';
$madeHash = '';

// A session ends after 2 hours without use.
if ($authed && (time() - (int) ($_SESSION['seen'] ?? 0)) > 7200) {
    $_SESSION['admin'] = false;
    $authed = false;
}
if ($authed) $_SESSION['seen'] = time();

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!hash_equals($csrf, (string) ($_POST['csrf'] ?? ''))) { http_response_code(400); exit('Bad form'); }
    $act = (string) ($_POST['act'] ?? '');
    if ($act === 'makehash') {
        // First run only (no password set yet): the hash line for config.php. A POST, so the
        // password never lands in the server's access log the way a ?query would.
        if ((string) cfg('admin_password_hash') === '') {
            $pw = (string) ($_POST['pw'] ?? '');
            if (strlen($pw) >= 12) $madeHash = password_hash($pw, PASSWORD_DEFAULT);
            else $msg = 'Use at least 12 characters.';
        }
    } elseif ($act === 'login') {
        if (!rate_ok('login', 8, 900)) { $msg = 'Too many tries. Wait 15 minutes.'; }
        elseif (cfg('admin_password_hash') && password_verify((string) ($_POST['pw'] ?? ''), (string) cfg('admin_password_hash'))) {
            session_regenerate_id(true);
            $_SESSION['admin'] = true;
            $_SESSION['seen'] = time();
            $authed = true;
        } else { $msg = 'Wrong password.'; }
    } elseif ($authed && ($act === 'update_api' || $act === 'update_site')) {
        // Pull the latest build from GitHub (the "hosting" branch made on every push to main).
        @set_time_limit(300);
        try {
            $zipPath = fetch_hosting_zip();
            $z = new ZipArchive();
            $version = [];
            if ($z->open($zipPath) === true) {
                for ($i = 0; $i < $z->numFiles; $i++) {
                    if (preg_match('#^[^/]+/VERSION\.json$#', (string) $z->getNameIndex($i))) { $version = json_decode((string) $z->getFromIndex($i), true) ?: []; break; }
                }
                $z->close();
            }
            if ($act === 'update_api') {
                [$w, $sk] = install_from_zip($zipPath, 'api', __DIR__, ['config.php', 'files/', 'pending/', 'data/']);
                $msg = "API updated: $w file(s) changed, $sk skipped.";
                $inst = installed_version();
                $inst['api'] = $version + ['at' => date('c')];
            } else {
                $root = (string) cfg('site_root');
                if ($root === '' || !is_dir($root)) throw new RuntimeException('Set site_root in config.php to the site folder (e.g. /home/you/public_html)');
                // Never write over this API if it lives inside the site's folder.
                $protect = [];
                $real = realpath($root);
                if ($real && strpos(__DIR__ . '/', $real . '/') === 0) $protect[] = trim(substr(__DIR__, strlen($real)), '/') . '/';
                [$w, $sk, $rm] = install_from_zip($zipPath, 'site', $root, $protect, true);
                $msg = "Site updated: $w file(s) changed, $rm old asset(s) removed, $sk skipped.";
                $inst = installed_version();
                $inst['site'] = $version + ['at' => date('c')];
            }
            @file_put_contents(dir_data() . '/installed.json', json_encode($inst));
            @unlink($zipPath);
        } catch (Throwable $e) {
            if (!empty($zipPath)) @unlink($zipPath);
            $msg = 'Update failed: ' . $e->getMessage();
        }
    } elseif ($authed && $act === 'site_theme') {
        $fest = (string) ($_POST['festival'] ?? 'auto');
        if (!array_key_exists($fest, SITE_FESTIVALS)) { $msg = 'Unknown theme.'; }
        elseif (save_site_settings(['festival' => $fest] + site_settings())) { $msg = 'Site theme: ' . SITE_FESTIVALS[$fest] . '. Visitors see it within a few minutes.'; }
        else { $msg = 'Could not save data/site.json (is data/ writable?).'; }
    } elseif ($act === 'logout') {
        $_SESSION = [];
        session_destroy();
        header('Location: admin.php');
        exit;
    } elseif ($authed) {
        $name = (string) ($_POST['name'] ?? '');
        if (!preg_match(NAME_RE, $name)) { $msg = 'Bad name.'; }
        else {
            $base = preg_replace('/\.(orion|odock)$/', '', $name);
            $from = $act === 'approve' || $act === 'reject' ? dir_pending() : dir_files();
            $group = array_merge([$name], shots_for($from, $name));
            if (is_file("$from/" . poster_name($name))) $group[] = poster_name($name);
            if ($act === 'approve') {
                if (!is_dir(dir_files())) @mkdir(dir_files(), 0755, true);
                foreach ($group as $f) { @rename("$from/$f", dir_files() . "/$f"); @touch(dir_files() . "/$f"); }
                make_poster(dir_files(), $name);
                $msg = "Approved $name.";
            } elseif ($act === 'reject' || $act === 'remove') {
                foreach ($group as $f) @unlink("$from/$f");
                $msg = ($act === 'reject' ? 'Rejected ' : 'Took down ') . $name . '.';
            }
        }
    }
}

// Lets the admin look at a waiting file (pending/ is not public).
if ($authed && isset($_GET['get'])) {
    $name = (string) $_GET['get'];
    $dir = dir_pending();
    $ok = preg_match(NAME_RE, $name) || preg_match('/^[a-z0-9_.-]+\.(home|drawer)\.(webp|jpg)$/', $name);
    if (!$ok || !is_file("$dir/$name")) { http_response_code(404); exit; }
    $isShot = (bool) preg_match('/\.(webp|jpg)$/', $name);
    header('Content-Type: ' . ($isShot ? (substr($name, -5) === '.webp' ? 'image/webp' : 'image/jpeg') : 'application/octet-stream'));
    if (!$isShot) header('Content-Disposition: attachment; filename="' . $name . '"');
    readfile("$dir/$name");
    exit;
}

/** title/author/description from a file's listing.json, for the table. */
function listing_of(string $path): array
{
    $z = new ZipArchive();
    if ($z->open($path) !== true) return [];
    $l = json_decode((string) $z->getFromName('listing.json'), true) ?: [];
    $z->close();
    return $l;
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Orion setups · admin</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0; background: #0f1012; color: #ece9e2; }
  main { max-width: 980px; margin: 0 auto; padding: 24px; }
  h1 { font-size: 22px; } h2 { font-size: 16px; margin-top: 32px; color: #f56a36; }
  table { width: 100%; border-collapse: collapse; }
  td, th { text-align: left; padding: 10px 8px; border-bottom: 1px solid #26282d; vertical-align: top; }
  img { width: 72px; border-radius: 8px; display: block; }
  button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid #3a3d44; background: #1b1d21; color: inherit; cursor: pointer; }
  button.ok { background: #f56a36; border-color: #f56a36; color: #111; }
  .msg { padding: 10px 14px; background: #1b1d21; border-radius: 8px; }
  small { color: #8b8f98; } form { display: inline; } a { color: #8fd3ff; }
  input[type=password] { font: inherit; padding: 8px; border-radius: 8px; border: 1px solid #3a3d44; background: #1b1d21; color: inherit; }
</style>
</head>
<body><main>
<h1>Orion setups</h1>
<?php if ($msg): ?><p class="msg"><?= h($msg) ?></p><?php endif; ?>

<?php if (!$authed): ?>
  <?php if (!cfg('admin_password_hash')): ?>
    <?php if ($madeHash): ?>
      <p>Paste this into <code>admin_password_hash</code> in <code>config.php</code>, then reload this page:</p>
      <p><code style="user-select:all;word-break:break-all"><?= h($madeHash) ?></code></p>
    <?php else: ?>
      <p>No admin password yet. Pick one (12+ characters) to get the line for <code>config.php</code>:</p>
      <form method="post">
        <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="makehash">
        <input type="password" name="pw" minlength="12" required autocomplete="new-password"> <button class="ok">Make hash</button>
      </form>
    <?php endif; ?>
  <?php else: ?>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="login">
      <input type="password" name="pw" placeholder="Password" autofocus required> <button class="ok">Sign in</button>
    </form>
  <?php endif; ?>
<?php else: ?>
  <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><button name="act" value="logout">Sign out</button></form>

  <h2>Site theme</h2>
  <?php $site = site_settings(); ?>
  <p><small>The festive look on orionlauncher.space. Visitors only get an on/off button; the theme itself is chosen here.</small></p>
  <form method="post" style="display:block;margin:10px 0">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="site_theme">
    <select name="festival" style="font:inherit;padding:7px;border-radius:8px;border:1px solid #3a3d44;background:#1b1d21;color:inherit">
      <?php foreach (SITE_FESTIVALS as $id => $label): ?>
        <option value="<?= h($id) ?>" <?= $site['festival'] === $id ? 'selected' : '' ?>><?= h($label) ?></option>
      <?php endforeach; ?>
    </select>
    <button class="ok">Save</button>
  </form>

  <h2>Update from GitHub</h2>
  <?php $inst = installed_version(); $fmt = fn($v) => $v ? substr((string) ($v['commit'] ?? ''), 0, 7) . ' · built ' . h((string) ($v['date'] ?? '')) . ' · installed ' . h((string) ($v['at'] ?? '')) : 'never'; ?>
  <p><small>Every push to <code>main</code> builds the site and publishes the <code>hosting</code> branch. These pull it here. Your settings, setups and uploads are never touched.</small></p>
  <form method="post" style="display:block;margin:10px 0">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <button class="ok" name="act" value="update_api">Update API</button>
    <small>API: <?= $fmt($inst['api'] ?? null) ?></small>
  </form>
  <form method="post" style="display:block;margin:10px 0">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <button class="ok" name="act" value="update_site" <?= cfg('site_root') ? '' : 'disabled' ?>>Update site</button>
    <small>Site: <?= cfg('site_root') ? $fmt($inst['site'] ?? null) . ' → ' . h((string) cfg('site_root')) : 'set <code>site_root</code> in config.php to host the site here too' ?></small>
  </form>

  <?php foreach (['Waiting for review' => [dir_pending(), true], 'Live' => [dir_files(), false]] as $label => [$dir, $pending]):
    $files = setup_files($dir); ?>
    <h2><?= h($label) ?> (<?= count($files) ?>)</h2>
    <?php if (!$files): ?><p><small>Nothing here.</small></p><?php else: ?>
    <table>
      <?php foreach ($files as $name => [$size, $mtime]):
        $l = listing_of("$dir/$name");
        $shots = shots_for($dir, $name);
        $url = $pending ? 'admin.php?get=' . rawurlencode($name) : rtrim((string) cfg('public_base'), '/') . '/' . rawurlencode($name);
      ?>
      <tr>
        <td><?php foreach ($shots as $s): ?><img src="<?= h($pending ? 'admin.php?get=' . rawurlencode($s) : 'files/' . rawurlencode($s)) ?>" alt=""><?php endforeach; ?></td>
        <td>
          <strong><?= h((string) ($l['title'] ?? $name)) ?></strong> <small>@<?= h((string) ($l['author'] ?? '')) ?></small><br>
          <small><?= h((string) ($l['description'] ?? '')) ?></small><br>
          <small><?= h($name) ?> · <?= number_format($size / 1048576, 2) ?> MB · <?= date('Y-m-d H:i', $mtime) ?></small>
          · <a href="<?= h($url) ?>">download</a>
        </td>
        <td style="white-space:nowrap">
          <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="name" value="<?= h($name) ?>">
          <?php if ($pending): ?>
            <button class="ok" name="act" value="approve">Approve</button>
            <button name="act" value="reject" onclick="return confirm('Delete this upload?')">Reject</button>
          <?php else: ?>
            <button name="act" value="remove" onclick="return confirm('Take this setup down and delete it?')">Take down</button>
          <?php endif; ?>
          </form>
        </td>
      </tr>
      <?php endforeach; ?>
    </table>
    <?php endif; ?>
  <?php endforeach; ?>
<?php endif; ?>
</main></body>
</html>
