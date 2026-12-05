<?php
/*
 * admin.php → Orion's control room: review setups, send push notifications to the app, edit the
 * docs, pick the site theme, pull updates from GitHub, change the password.
 * Sign in with the password whose hash is in config.php (or the one changed here, data/auth.json).
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

session_set_cookie_params(['httponly' => true, 'secure' => !empty($_SERVER['HTTPS']), 'samesite' => 'Strict']);
session_start();
header('X-Frame-Options: DENY');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https:; style-src 'unsafe-inline'; script-src 'unsafe-inline'");

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
$csrf = $_SESSION['csrf'];
$authed = !empty($_SESSION['admin']);
$msg = '';
$madeHash = '';
$tabs = ['home' => 'Dashboard', 'setups' => 'Setups', 'push' => 'Notifications', 'docs' => 'Docs', 'site' => 'Site', 'account' => 'Account'];
$tab = isset($tabs[$_GET['tab'] ?? '']) ? (string) $_GET['tab'] : 'home';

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
        if (admin_hash() === '') {
            $pw = (string) ($_POST['pw'] ?? '');
            if (strlen($pw) >= 12) $madeHash = password_hash($pw, PASSWORD_DEFAULT);
            else $msg = 'Use at least 12 characters.';
        }
    } elseif ($act === 'login') {
        if (!rate_ok('login', 8, 900)) { $msg = 'Too many tries. Wait 15 minutes.'; }
        elseif (admin_hash() !== '' && password_verify((string) ($_POST['pw'] ?? ''), admin_hash())) {
            session_regenerate_id(true);
            $_SESSION['admin'] = true;
            $_SESSION['seen'] = time();
            $authed = true;
        } else { $msg = 'Wrong password.'; }
    } elseif ($authed && ($act === 'update_api' || $act === 'update_site')) {
        $msg = run_update($act === 'update_api' ? 'api' : 'site');
        $tab = 'site';
    } elseif ($authed && $act === 'site_theme') {
        $tab = 'site';
        $fest = (string) ($_POST['festival'] ?? 'auto');
        if (!array_key_exists($fest, SITE_FESTIVALS)) { $msg = 'Unknown theme.'; }
        elseif (save_site_settings(['festival' => $fest] + site_settings())) { $msg = 'Site theme: ' . SITE_FESTIVALS[$fest] . '. Visitors see it within a few minutes.'; }
        else { $msg = 'Could not save data/site.json (is data/ writable?).'; }
    } elseif ($authed && $act === 'push_key') {
        $raw = is_uploaded_file($_FILES['key']['tmp_name'] ?? '') ? (string) file_get_contents($_FILES['key']['tmp_name']) : (string) ($_POST['key_text'] ?? '');
        $k = json_decode($raw, true);
        if (!is_array($k) || ($k['type'] ?? '') !== 'service_account' || empty($k['private_key']) || empty($k['client_email']) || empty($k['project_id'])) {
            $msg = 'That is not a Firebase service-account key (Project settings → Service accounts → Generate new private key).';
        } elseif (!openssl_pkey_get_private((string) $k['private_key'])) {
            $msg = 'The key inside that file could not be read.';
        } else {
            data_write('fcm-key.json', ['type' => 'service_account', 'project_id' => $k['project_id'], 'client_email' => $k['client_email'], 'private_key' => $k['private_key']]);
            @unlink(dir_data() . '/fcm-token.json');
            $msg = 'Firebase key saved for project ' . $k['project_id'] . '.';
        }
        $tab = 'push';
    } elseif ($authed && $act === 'push_key_remove') {
        @unlink(dir_data() . '/fcm-key.json');
        @unlink(dir_data() . '/fcm-token.json');
        $msg = 'Firebase key removed.';
        $tab = 'push';
    } elseif ($authed && $act === 'push_send') {
        $tab = 'push';
        $p = fn(string $k, int $max = 500) => trim(mb_substr((string) ($_POST[$k] ?? ''), 0, $max));
        $test = $p('send_to') === 'token';
        if (!rate_ok('push', $test ? 60 : 12, 3600)) { $msg = 'Too many sends this hour. Wait a bit.'; }
        else {
            $tapKey = $p('tap', 40);
            $tap = PUSH_TAP_TARGETS[$tapKey] ?? PUSH_TAP_TARGETS['play'];
            $buttonUrl = $tapKey === 'url' ? $p('tap_url', 400) : (string) $tap[1];
            $min = $p('min_version', 6); $max = $p('max_version', 6);
            switch ($p('versions', 10)) {
                case 'older': $min = ''; $max = (string) ((int) $p('version_n', 6) - 1); break;
                case 'only': $min = $max = (string) (int) $p('version_n', 6); break;
                case 'newer': $min = (string) (int) $p('version_n', 6); $max = ''; break;
                default: $min = $max = '';
            }
            // A tap target older apps don't know: send it only to versions that do.
            if ($tap[2] && ($min === '' || (int) $min < $tap[2])) $min = (string) $tap[2];
            $changelog = array_values(array_filter(array_map('trim', preg_split('/\R/', $p('changelog', 2000)))));
            $data = [
                'type' => 'update', 'update_id' => 'u' . time(), 'display' => $p('display', 20) ?: 'both',
                'title' => $p('title', 120), 'body' => $p('body', 600),
                'notification_title' => $p('notification_title', 120), 'notification_body' => $p('notification_body', 300),
                'image_url' => $p('image_url', 400), 'video_url' => $p('video_url', 400),
                'button_text' => $p('button_text', 40), 'button_url' => $buttonUrl, 'dismiss_text' => $p('dismiss_text', 40),
                'min_version' => $min, 'max_version' => $max,
                'expires_at' => $p('expires', 30) ? (string) strtotime($p('expires', 30)) : '',
                'changelog' => $changelog ? json_encode($changelog, JSON_UNESCAPED_UNICODE) : '',
                'wifi_only' => !empty($_POST['wifi_only']) ? 'true' : '',
            ];
            if ($data['title'] === '' && $data['notification_title'] === '') { $msg = 'Give it a title.'; }
            else {
                try {
                    $target = $test ? ['token' => $p('token', 400)] : ['topic' => $p('topic', 60) ?: 'updates'];
                    if ($test && $target['token'] === '') throw new RuntimeException('Paste the test device token.');
                    $name = fcm_send($target, $data);
                    $log = data_read('push-log.json');
                    array_unshift($log, ['at' => date('c'), 'to' => $test ? 'test device' : 'topic ' . $target['topic'], 'title' => $data['title'] ?: $data['notification_title'],
                        'body' => $data['body'] ?: $data['notification_body'], 'display' => $data['display'], 'versions' => trim(($min !== '' ? "$min+" : '') . ($max !== '' ? " ≤$max" : '')) ?: 'all', 'id' => $name]);
                    data_write('push-log.json', array_slice($log, 0, 60));
                    $msg = ($test ? 'Test sent to the device.' : 'Sent to everyone on the topic.') . ' Phones get it within a minute or two.';
                } catch (Throwable $e) { $msg = 'Not sent: ' . $e->getMessage(); }
            }
        }
    } elseif ($authed && $act === 'docs_save') {
        $tab = 'docs';
        $notes = [];
        foreach (DOC_CHAPTER_IDS as $id => $_) {
            $t = trim(mb_substr((string) ($_POST['note'][$id] ?? ''), 0, 4000));
            if ($t !== '') $notes[$id] = $t;
        }
        $fixes = [];
        foreach (preg_split('/\R/', (string) ($_POST['fixes'] ?? '')) as $line) {
            if (strpos($line, '=>') === false) continue;
            [$f, $r] = array_map('trim', explode('=>', $line, 2));
            if ($f !== '') $fixes[] = ['find' => mb_substr($f, 0, 300), 'replace' => mb_substr($r, 0, 600)];
        }
        $tone = in_array($_POST['banner_tone'] ?? '', ['info', 'new', 'warn'], true) ? $_POST['banner_tone'] : 'info';
        $ok = data_write('docs.json', ['banner' => ['text' => trim(mb_substr((string) ($_POST['banner'] ?? ''), 0, 2000)), 'tone' => $tone],
            'notes' => $notes, 'fixes' => array_slice($fixes, 0, 200), 'updated' => date('c')]);
        $msg = $ok ? 'Docs saved. The docs page shows it within a couple of minutes.' : 'Could not save data/docs.json (is data/ writable?).';
    } elseif ($authed && $act === 'telegram') {
        $tab = 'account';
        $t = tg_settings();
        $token = trim((string) ($_POST['token'] ?? '')) ?: $t['token'];
        $admins = array_values(array_unique(array_filter(array_map('intval', preg_split('/[\s,;]+/', (string) ($_POST['admins'] ?? ''))))));
        if ($token !== '' && !preg_match('/^\d+:[A-Za-z0-9_-]{30,}$/', $token)) { $msg = 'That does not look like a bot token (from @BotFather).'; }
        else {
            $secret = $t['secret'] ?: bin2hex(random_bytes(16));
            data_write('telegram.json', ['token' => $token, 'admins' => array_slice($admins, 0, 20), 'secret' => $secret]);
            if ($token === '') { $msg = 'Telegram bot turned off.'; }
            else {
                $hook = 'https://' . ($_SERVER['HTTP_HOST'] ?? '') . rtrim(dirname((string) $_SERVER['SCRIPT_NAME']), '/') . '/tg.php';
                $r = tg_api('setWebhook', ['url' => $hook, 'secret_token' => $secret, 'allowed_updates' => ['message', 'callback_query'], 'drop_pending_updates' => true]);
                tg_api('setMyCommands', ['commands' => TG_COMMANDS]);
                $msg = !empty($r['ok']) ? 'Bot connected. ' . count($admins) . ' admin(s).' : 'Saved, but Telegram said: ' . ($r['description'] ?? 'no answer');
                if (!empty($r['ok']) && !empty($_POST['test'])) {
                    foreach ($admins as $c) tg_api('sendMessage', ['chat_id' => $c, 'text' => "👋 Orion admin bot is connected. You'll get new setups here. Send /help for commands."]);
                    $msg .= ' Test message sent.';
                }
            }
        }
    } elseif ($authed && $act === 'password') {
        $tab = 'account';
        $new = (string) ($_POST['new'] ?? '');
        if (!password_verify((string) ($_POST['current'] ?? ''), admin_hash())) $msg = 'The current password is wrong.';
        elseif (strlen($new) < 12) $msg = 'Use at least 12 characters.';
        elseif ($new !== (string) ($_POST['again'] ?? '')) $msg = 'The two new passwords differ.';
        elseif (data_write('auth.json', ['hash' => password_hash($new, PASSWORD_DEFAULT), 'at' => date('c')])) { session_regenerate_id(true); $msg = 'Password changed.'; }
        else $msg = 'Could not save the password (is data/ writable?).';
    } elseif ($act === 'logout') {
        $_SESSION = [];
        session_destroy();
        header('Location: admin.php');
        exit;
    } elseif ($authed && in_array($act, ['approve', 'reject', 'remove'], true)) {
        $tab = 'setups';
        $msg = setup_decide($act, (string) ($_POST['name'] ?? ''));
    }
}

// Open admin tabs ask every minute how many setups wait, for the browser notification.
if ($authed && isset($_GET['poll'])) {
    header('Content-Type: application/json');
    $p = setup_files(dir_pending());
    echo json_encode(['pending' => count($p), 'newest' => $p ? max(array_column($p, 1)) : 0]);
    exit;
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

?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Orion · admin</title>
<style>
  :root { --bg: #0d0e10; --panel: #15171a; --panel2: #1c1f23; --line: #272a30; --text: #ece9e2; --mute: #8d919a; --accent: #f56a36; --ok: #3fb68b; --warn: #e0a92e; --bad: #e5534b; }
  * { box-sizing: border-box; }
  body { font: 14.5px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin: 0; background: var(--bg); color: var(--text); }
  a { color: #8fd3ff; }
  code { font: 12.5px ui-monospace, Consolas, monospace; background: var(--panel2); padding: 1px 5px; border-radius: 5px; }
  .shell { display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
  nav { background: var(--panel); border-right: 1px solid var(--line); padding: 20px 12px; position: sticky; top: 0; height: 100vh; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 17px; padding: 0 10px 20px; }
  .brand i { width: 26px; height: 26px; border-radius: 50%; border: 3px solid var(--accent); display: block; }
  nav a.tab { display: flex; justify-content: space-between; align-items: center; padding: 9px 12px; border-radius: 10px; color: var(--text); text-decoration: none; margin-bottom: 2px; }
  nav a.tab:hover { background: var(--panel2); }
  nav a.tab.on { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font-weight: 600; }
  .pill { font-size: 11.5px; padding: 1px 8px; border-radius: 99px; background: var(--accent); color: #111; font-weight: 700; }
  nav form { margin-top: 18px; padding: 0 4px; }
  main { padding: 28px 32px 60px; max-width: 1100px; width: 100%; }
  h1 { font-size: 24px; margin: 0 0 4px; } .sub { color: var(--mute); margin: 0 0 22px; }
  h2 { font-size: 15px; margin: 0 0 12px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 20px; margin-bottom: 18px; }
  .grid { display: grid; gap: 14px; } .g2 { grid-template-columns: 1fr 1fr; } .g3 { grid-template-columns: repeat(3, 1fr); } .g4 { grid-template-columns: repeat(4, 1fr); }
  .stat b { display: block; font-size: 28px; } .stat span { color: var(--mute); font-size: 13px; }
  .stat a { text-decoration: none; color: inherit; display: block; }
  label { display: block; font-size: 12.5px; color: var(--mute); margin: 12px 0 5px; }
  input[type=text], input[type=password], input[type=url], input[type=number], input[type=datetime-local], input[type=email], select, textarea {
    font: inherit; width: 100%; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel2); color: var(--text); }
  textarea { min-height: 90px; resize: vertical; }
  input:focus, select:focus, textarea:focus { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); border-color: transparent; }
  button, .btn { font: inherit; font-weight: 600; padding: 8px 15px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel2); color: var(--text); cursor: pointer; text-decoration: none; display: inline-block; }
  button:hover { filter: brightness(1.15); }
  button.ok { background: var(--accent); border-color: var(--accent); color: #111; }
  button.green { background: var(--ok); border-color: var(--ok); color: #071; color: #06140e; }
  button.danger { color: var(--bad); }
  button:disabled { opacity: .5; cursor: not-allowed; }
  .msg { padding: 12px 16px; border-radius: 12px; background: color-mix(in srgb, var(--accent) 14%, var(--panel)); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); margin-bottom: 18px; }
  .hint { color: var(--mute); font-size: 13px; margin: 6px 0 0; }
  .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .setup { display: grid; grid-template-columns: auto 1fr auto; gap: 16px; padding: 16px 0; border-top: 1px solid var(--line); align-items: start; }
  .setup:first-of-type { border-top: 0; }
  .shots { display: flex; gap: 6px; } .shots img { width: 78px; height: 160px; object-fit: cover; border-radius: 10px; background: var(--panel2); }
  .shots .none { width: 78px; height: 160px; border-radius: 10px; background: var(--panel2); display: grid; place-items: center; color: var(--mute); font-size: 12px; text-align: center; }
  .setup .meta small { color: var(--mute); }
  .tag { font-size: 11.5px; padding: 2px 8px; border-radius: 99px; background: var(--panel2); color: var(--mute); }
  .acts { display: flex; flex-direction: column; gap: 8px; min-width: 120px; }
  .log { width: 100%; border-collapse: collapse; font-size: 13.5px; } .log td, .log th { text-align: left; padding: 8px 6px; border-bottom: 1px solid var(--line); vertical-align: top; } .log th { color: var(--mute); font-weight: 500; }
  .seg { display: inline-flex; background: var(--panel2); border-radius: 10px; padding: 3px; gap: 3px; flex-wrap: wrap; }
  .seg input { display: none; } .seg label { margin: 0; padding: 6px 12px; border-radius: 8px; cursor: pointer; color: var(--text); font-size: 13.5px; }
  .seg input:checked + label { background: var(--accent); color: #111; font-weight: 600; }
  .phone { width: 300px; border-radius: 30px; background: #000; padding: 12px; border: 1px solid #333; position: sticky; top: 20px; }
  .phone .scr { background: linear-gradient(160deg, #3b2a5a, #1b1020 60%); border-radius: 22px; min-height: 520px; padding: 14px 10px; }
  .noti { background: rgba(32,33,38,.96); border-radius: 18px; padding: 12px 14px; font-size: 13px; }
  .noti .app { color: var(--mute); font-size: 11.5px; margin-bottom: 4px; display: flex; gap: 6px; align-items: center; } .noti .app i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--accent); display: inline-block; }
  .noti b { display: block; } .noti img { width: 100%; border-radius: 10px; margin-top: 8px; max-height: 140px; object-fit: cover; }
  .dlg { margin-top: 16px; background: #22242a; border-radius: 20px; padding: 16px; font-size: 13px; } .dlg b { font-size: 16px; display: block; margin-bottom: 6px; }
  .dlg ul { padding-left: 18px; margin: 8px 0; } .dlg .bt { margin-top: 12px; display: flex; justify-content: flex-end; gap: 8px; } .dlg .bt span { padding: 6px 12px; border-radius: 99px; background: var(--accent); color: #111; font-weight: 600; } .dlg .bt span.ghost { background: none; color: var(--text); }
  details { background: var(--panel2); border-radius: 12px; padding: 10px 14px; margin-bottom: 8px; } details summary { cursor: pointer; font-weight: 600; }
  details summary .tag { margin-left: 8px; background: color-mix(in srgb, var(--accent) 25%, transparent); color: var(--accent); }
  .busy { position: fixed; inset: 0; background: rgba(8,9,11,.72); backdrop-filter: blur(6px); display: grid; place-items: center; z-index: 50; }
  .busy[hidden] { display: none; }
  .busy .box { background: var(--panel); border: 1px solid var(--line); border-radius: 18px; padding: 26px 30px; width: min(380px, 90vw); text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,.5); }
  .busy .spin { width: 42px; height: 42px; margin: 0 auto 16px; border-radius: 50%; border: 4px solid var(--panel2); border-top-color: var(--accent); animation: spin .8s linear infinite; }
  .busy b { display: block; font-size: 16px; margin-bottom: 6px; } .busy p { margin: 0; color: var(--mute); font-size: 13.5px; min-height: 2.6em; }
  .busy .bar { height: 4px; background: var(--panel2); border-radius: 99px; overflow: hidden; margin-top: 16px; } .busy .bar i { display: block; height: 100%; width: 30%; background: var(--accent); border-radius: 99px; animation: slide 1.4s ease-in-out infinite; }
  @keyframes spin { to { transform: rotate(360deg); } } @keyframes slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(340%); } }
  .login { max-width: 380px; margin: 14vh auto; } .login .card { padding: 28px; }
  @media (max-width: 860px) {
    .shell { grid-template-columns: 1fr; } nav { position: static; height: auto; display: flex; flex-wrap: wrap; gap: 4px; padding: 12px; } .brand { width: 100%; padding-bottom: 8px; } nav form { margin: 0; }
    main { padding: 18px 14px 50px; } .g2, .g3, .g4 { grid-template-columns: 1fr 1fr; } .setup { grid-template-columns: 1fr; } .acts { flex-direction: row; } .phone { position: static; width: 100%; max-width: 320px; }
  }
</style>
</head>
<body>
<?php if (!$authed): ?>
<div class="login">
  <div class="brand" style="justify-content:center"><i></i> Orion admin</div>
  <?php if ($msg): ?><p class="msg"><?= h($msg) ?></p><?php endif; ?>
  <div class="card">
  <?php if (admin_hash() === ''): ?>
    <?php if ($madeHash): ?>
      <h2>Almost there</h2>
      <p class="hint">Paste this into <code>admin_password_hash</code> in <code>config.php</code>, then reload this page:</p>
      <p><code style="user-select:all;word-break:break-all;display:block;padding:10px"><?= h($madeHash) ?></code></p>
    <?php else: ?>
      <h2>Set the admin password</h2>
      <p class="hint">Pick one (12+ characters) to get the line for <code>config.php</code>. Every admin signs in with it.</p>
      <form method="post">
        <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="makehash">
        <label>Password</label><input type="password" name="pw" minlength="12" required autocomplete="new-password">
        <p><button class="ok">Make hash</button></p>
      </form>
    <?php endif; ?>
  <?php else: ?>
    <h2>Sign in</h2>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="login">
      <input type="password" name="pw" placeholder="Admin password" autofocus required autocomplete="current-password">
      <p><button class="ok" style="width:100%">Sign in</button></p>
    </form>
    <p class="hint">Forgot it? In cPanel, empty <code>admin_password_hash</code> in <code>config.php</code> and delete <code>data/auth.json</code>, then open this page to set a new one.</p>
  <?php endif; ?>
  </div>
</div>
<?php else:
  $pendingList = setup_files(dir_pending());
  $liveList = setup_files(dir_files());
  $pushLog = data_read('push-log.json');
  $fcm = fcm_key();
  $inst = installed_version();
  $docs = docs_settings();
  $tg = tg_settings();
  $site = site_settings();
  $fmt = fn($v) => $v ? substr((string) ($v['commit'] ?? ''), 0, 7) . ' · installed ' . h(substr((string) ($v['at'] ?? ''), 0, 16)) : 'never';
?>
<div class="shell">
  <nav>
    <div class="brand"><i></i> Orion admin</div>
    <?php foreach ($tabs as $id => $label): ?>
      <a class="tab <?= $tab === $id ? 'on' : '' ?>" href="admin.php?tab=<?= $id ?>"><?= h($label) ?>
        <?php if ($id === 'setups' && $pendingList): ?><span class="pill"><?= count($pendingList) ?></span><?php endif; ?></a>
    <?php endforeach; ?>
    <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><button name="act" value="logout" style="width:100%">Sign out</button></form>
  </nav>
  <main>
  <?php if ($msg): ?><p class="msg"><?= h($msg) ?></p><?php endif; ?>

  <?php if ($tab === 'home'): ?>
    <h1>Dashboard</h1><p class="sub">Everything about orionlauncher.space and the app's pushes, in one place.</p>
    <div class="grid g4">
      <div class="card stat"><a href="admin.php?tab=setups"><b style="color:<?= $pendingList ? 'var(--accent)' : 'inherit' ?>"><?= count($pendingList) ?></b><span>setups waiting</span></a></div>
      <div class="card stat"><a href="admin.php?tab=setups#live"><b><?= count($liveList) ?></b><span>setups live</span></a></div>
      <div class="card stat"><a href="admin.php?tab=push"><b><?= count($pushLog) ?></b><span>pushes sent<?= $fcm ? '' : ' · key missing' ?></span></a></div>
      <div class="card stat"><a href="admin.php?tab=docs"><b><?= count($docs['notes']) + count($docs['fixes']) + ($docs['banner']['text'] !== '' ? 1 : 0) ?></b><span>docs edits live</span></a></div>
    </div>
    <div class="grid g2">
      <div class="card">
        <h2>Alerts on this device</h2>
        <p class="hint">Get a notification here when a new setup waits for review (while an admin page is open). For alerts anywhere, connect the Telegram bot under <a href="admin.php?tab=account">Account</a>.</p>
        <p><button type="button" class="ok" data-notify-on>Turn on notifications</button> <span class="hint" data-notify-state></span></p>
      </div>
      <div class="card">
        <h2>Site</h2>
        <p class="hint">Theme: <b><?= h(SITE_FESTIVALS[$site['festival']]) ?></b><br>API: <?= $fmt($inst['api'] ?? null) ?><br>Site: <?= $fmt($inst['site'] ?? null) ?></p>
        <p><a class="btn" href="admin.php?tab=site">Theme & updates</a></p>
      </div>
    </div>
    <?php if ($pushLog): ?><div class="card"><h2>Last pushes</h2><table class="log"><tr><th>When</th><th>Title</th><th>To</th></tr>
      <?php foreach (array_slice($pushLog, 0, 5) as $l): ?><tr><td><?= h(substr((string) $l['at'], 0, 16)) ?></td><td><?= h((string) $l['title']) ?></td><td><?= h((string) $l['to']) ?> · <?= h((string) $l['versions']) ?></td></tr><?php endforeach; ?>
    </table></div><?php endif; ?>

  <?php elseif ($tab === 'setups'): ?>
    <h1>Setups</h1><p class="sub">Approve to publish on the gallery. Reject deletes the upload for good. Nothing with nudity, hate or someone else's private data.</p>
    <?php foreach (['Waiting for review' => [dir_pending(), true, $pendingList, 'pending'], 'Live' => [dir_files(), false, $liveList, 'live']] as $label => [$dir, $pending, $files, $anchor]): ?>
      <div class="card" id="<?= $anchor ?>">
        <div class="row" style="justify-content:space-between"><h2><?= h($label) ?> · <?= count($files) ?></h2>
          <?php if (!$pending && $files): ?><input type="text" placeholder="Filter…" style="max-width:220px" data-filter></div><?php else: ?></div><?php endif; ?>
        <?php if (!$files): ?><p class="hint"><?= $pending ? 'Nothing waiting. 🎉' : 'Nothing live yet.' ?></p><?php endif; ?>
        <?php foreach ($files as $name => [$size, $mtime]):
          $l = listing_of("$dir/$name");
          $shots = shots_for($dir, $name);
          $url = $pending ? 'admin.php?get=' . rawurlencode($name) : rtrim((string) cfg('public_base'), '/') . '/' . rawurlencode($name);
        ?>
        <div class="setup" data-item="<?= h(strtolower(($l['title'] ?? '') . ' ' . ($l['author'] ?? '') . ' ' . $name)) ?>">
          <div class="shots">
            <?php foreach ($shots as $s): ?><a href="<?= h($pending ? 'admin.php?get=' . rawurlencode($s) : 'files/' . rawurlencode($s)) ?>" target="_blank"><img loading="lazy" src="<?= h($pending ? 'admin.php?get=' . rawurlencode($s) : 'files/' . rawurlencode($s)) ?>" alt=""></a><?php endforeach; ?>
            <?php if (!$shots): ?><div class="none">no<br>screenshots</div><?php endif; ?>
          </div>
          <div class="meta">
            <b style="font-size:16px"><?= h((string) ($l['title'] ?? $name)) ?></b> <small>@<?= h((string) ($l['author'] ?? '')) ?></small>
            <p style="margin:6px 0"><?= h((string) ($l['description'] ?? '')) ?: '<small>No description.</small>' ?></p>
            <div class="row"><span class="tag"><?= substr($name, -6) === '.odock' ? 'Edge Deck' : 'Orion' ?></span><span class="tag"><?= number_format($size / 1048576, 2) ?> MB</span><span class="tag"><?= date('M j, H:i', $mtime) ?></span><a href="<?= h($url) ?>" style="font-size:13px">download</a></div>
          </div>
          <form method="post" class="acts"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="name" value="<?= h($name) ?>">
            <?php if ($pending): ?>
              <button class="green" name="act" value="approve">✓ Approve</button>
              <button class="danger" name="act" value="reject" onclick="return confirm('Reject and delete this upload?')">✕ Reject</button>
            <?php else: ?>
              <button class="danger" name="act" value="remove" onclick="return confirm('Take this setup down and delete it?')">Take down</button>
            <?php endif; ?>
          </form>
        </div>
        <?php endforeach; ?>
      </div>
    <?php endforeach; ?>

  <?php elseif ($tab === 'push'): ?>
    <h1>Notifications</h1><p class="sub">Send an update notification and/or the in-app update dialog to Orion users through Firebase.</p>
    <?php if (!$fcm): ?>
      <div class="card"><h2>1 · Connect Firebase</h2>
        <p class="hint">Firebase console → <b>orion-launcher-app</b> → Project settings → Service accounts → <b>Generate new private key</b>. Upload that JSON here once; it's stored in the private <code>data/</code> folder and every admin can send.</p>
        <form method="post" enctype="multipart/form-data" class="row" style="margin-top:12px"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="push_key">
          <input type="file" name="key" accept=".json,application/json" required> <button class="ok">Save key</button></form>
      </div>
    <?php endif; ?>
    <form method="post" class="grid" style="grid-template-columns: 1fr 320px; align-items:start" data-push-form>
      <div class="card">
        <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="push_send">
        <label>Show as</label>
        <div class="seg"><?php foreach (['both' => 'Notification + dialog', 'notification' => 'Notification only', 'dialog' => 'In-app dialog only'] as $v => $t): ?><input type="radio" name="display" id="d-<?= $v ?>" value="<?= $v ?>" <?= $v === 'both' ? 'checked' : '' ?>><label for="d-<?= $v ?>"><?= $t ?></label><?php endforeach; ?></div>
        <div class="grid g2"><div><label>Title</label><input type="text" name="title" maxlength="120" placeholder="Orion 2.6 is here" required data-pv="title"></div>
          <div><label>Button text</label><input type="text" name="button_text" maxlength="40" placeholder="Update" data-pv="button"></div></div>
        <label>Message</label><textarea name="body" maxlength="600" placeholder="Faster drawer, new clocks and lyrics under the clock." data-pv="body"></textarea>
        <label>What's new (one per line, shown in the dialog)</label><textarea name="changelog" placeholder="Song lyrics under the clock&#10;Smaller backups&#10;Bug fixes" data-pv="changelog"></textarea>
        <div class="grid g2"><div><label>Picture URL (optional)</label><input type="url" name="image_url" placeholder="https://…/banner.jpg" data-pv="image"></div>
          <div><label>Video URL for the dialog (optional)</label><input type="url" name="video_url" placeholder="https://…/whatsnew.mp4"></div></div>
        <div class="grid g2"><div><label>Tapping opens</label><select name="tap" data-tap><?php foreach (PUSH_TAP_TARGETS as $k => [$t, , $since]): ?><option value="<?= h($k) ?>"><?= h($t) ?><?= $since ? " (v$since+)" : '' ?></option><?php endforeach; ?></select></div>
          <div data-tap-url hidden><label>Link</label><input type="url" name="tap_url" placeholder="https://orionlauncher.space/docs"></div></div>
        <label>Who gets it (app version code; the latest release is <?= h((string) (cfg('app_version_code') ?: 25)) ?>)</label>
        <div class="row"><div class="seg"><?php foreach (['all' => 'Everyone', 'older' => 'Older than', 'only' => 'Only', 'newer' => 'This and newer'] as $v => $t): ?><input type="radio" name="versions" id="v-<?= $v ?>" value="<?= $v ?>" <?= $v === 'all' ? 'checked' : '' ?>><label for="v-<?= $v ?>"><?= $t ?></label><?php endforeach; ?></div>
          <input type="number" name="version_n" min="1" max="9999" placeholder="25" style="width:90px"></div>
        <details style="margin-top:14px"><summary>More options</summary>
          <div class="grid g2"><div><label>Notification title (if different)</label><input type="text" name="notification_title" maxlength="120"></div><div><label>Notification text (if different)</label><input type="text" name="notification_body" maxlength="300"></div></div>
          <div class="grid g2"><div><label>Dismiss button</label><input type="text" name="dismiss_text" maxlength="40" placeholder="Later"></div><div><label>Stop showing after</label><input type="datetime-local" name="expires"></div></div>
          <label><input type="checkbox" name="wifi_only" value="1"> Download the video on Wi-Fi only</label>
          <label>Topic</label><input type="text" name="topic" value="updates" pattern="[A-Za-z0-9_.~%-]+"><p class="hint"><code>updates</code> reaches every install; <code>updates_v25</code> only version 25.</p>
        </details>
        <label>Send to</label>
        <div class="row"><div class="seg"><input type="radio" name="send_to" id="s-all" value="topic" checked><label for="s-all">Everyone on the topic</label><input type="radio" name="send_to" id="s-token" value="token"><label for="s-token">One device (FCM token)</label></div></div>
        <div data-token><label>Test device FCM token</label><input type="text" name="token" placeholder="The device's FCM registration token" data-token-input></div>
        <p style="margin-top:16px"><button class="ok" <?= $fcm ? '' : 'disabled' ?> data-send data-busy="Sending the notification">Send to everyone</button></p>
      </div>
      <div><div class="phone"><div class="scr">
        <div class="noti" data-pv-noti><div class="app"><i></i> Orion · now</div><b data-o="title">Orion 2.6 is here</b><span data-o="body">Faster drawer, new clocks…</span><img data-o="image" hidden alt=""></div>
        <div class="dlg" data-pv-dlg><b data-o="title">Orion 2.6 is here</b><span data-o="body"></span><ul data-o="changelog"></ul><div class="bt"><span class="ghost">Later</span><span data-o="button">Update</span></div></div>
      </div></div><p class="hint" style="text-align:center">Preview</p></div>
    </form>
    <?php if ($fcm): ?>
      <div class="card"><h2>Firebase</h2><p class="hint">Connected to <b><?= h((string) $fcm['project_id']) ?></b> as <?= h((string) $fcm['client_email']) ?>.</p>
        <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><button class="danger" name="act" value="push_key_remove" onclick="return confirm('Remove the Firebase key? Nobody can send until it is uploaded again.')">Remove key</button></form></div>
    <?php endif; ?>
    <div class="card"><h2>History</h2>
      <?php if (!$pushLog): ?><p class="hint">Nothing sent yet.</p><?php else: ?>
      <table class="log"><tr><th>When</th><th>Title</th><th>Shown as</th><th>To</th></tr>
        <?php foreach ($pushLog as $l): ?><tr><td><?= h(substr((string) $l['at'], 0, 16)) ?></td><td><b><?= h((string) $l['title']) ?></b><br><small style="color:var(--mute)"><?= h(mb_substr((string) $l['body'], 0, 90)) ?></small></td><td><?= h((string) $l['display']) ?></td><td><?= h((string) $l['to']) ?><br><small style="color:var(--mute)">versions <?= h((string) $l['versions']) ?></small></td></tr><?php endforeach; ?>
      </table><?php endif; ?>
    </div>

  <?php elseif ($tab === 'docs'): ?>
    <h1>Docs</h1><p class="sub">Edit what <a href="https://orionlauncher.space/docs" target="_blank">orionlauncher.space/docs</a> shows, live within a couple of minutes, no rebuild. Text: blank line = new paragraph, <code>- </code> = bullet, <code>**bold**</code>, <code>[text](https://link)</code>.</p>
    <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="docs_save">
      <div class="card"><h2>Banner at the top of the docs</h2>
        <div class="seg" style="margin-bottom:8px"><?php foreach (['info' => 'Info', 'new' => 'New', 'warn' => 'Heads-up'] as $v => $t): ?><input type="radio" name="banner_tone" id="t-<?= $v ?>" value="<?= $v ?>" <?= $docs['banner']['tone'] === $v ? 'checked' : '' ?>><label for="t-<?= $v ?>"><?= $t ?></label><?php endforeach; ?></div>
        <textarea name="banner" placeholder="Empty = no banner. e.g. **2.6 is out:** lyrics under the clock. [See what's new](#clock-studio)"><?= h($docs['banner']['text']) ?></textarea></div>
      <div class="card"><h2>Notes inside chapters</h2><p class="hint" style="margin-bottom:12px">Shown at the top of the chapter, under its title. Use it for new features, changed steps or fixes.</p>
        <?php foreach (DOC_CHAPTER_IDS as $id => $title): $has = trim((string) ($docs['notes'][$id] ?? '')) !== ''; ?>
          <details <?= $has ? 'open' : '' ?>><summary><?= h($title) ?><?= $has ? '<span class="tag">edited</span>' : '' ?></summary>
            <textarea name="note[<?= h($id) ?>]" style="margin-top:10px"><?= h((string) ($docs['notes'][$id] ?? '')) ?></textarea></details>
        <?php endforeach; ?></div>
      <div class="card"><h2>Text fixes</h2><p class="hint" style="margin-bottom:10px">Change any wording on the docs page, one per line: <code>old text =&gt; new text</code>.</p>
        <textarea name="fixes" style="min-height:140px;font-family:ui-monospace,Consolas,monospace" placeholder="60+ styles => 70+ styles"><?php foreach ($docs['fixes'] as $f) echo h($f['find'] . ' => ' . $f['replace']) . "\n"; ?></textarea></div>
      <p><button class="ok" data-busy="Saving the docs">Save docs</button> <span class="hint"><?= $docs['updated'] ? 'Last saved ' . h(substr($docs['updated'], 0, 16)) : '' ?></span></p>
    </form>

  <?php elseif ($tab === 'site'): ?>
    <h1>Site</h1><p class="sub">The look of orionlauncher.space and pulling new versions from GitHub.</p>
    <div class="card"><h2>Festive theme</h2><p class="hint">Visitors only get an on/off button; the theme is chosen here.</p>
      <form method="post" class="row" style="margin-top:10px"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="site_theme">
        <select name="festival" style="max-width:320px"><?php foreach (SITE_FESTIVALS as $id => $label): ?><option value="<?= h($id) ?>" <?= $site['festival'] === $id ? 'selected' : '' ?>><?= h($label) ?></option><?php endforeach; ?></select>
        <button class="ok">Save</button></form></div>
    <div class="card"><h2>Update from GitHub</h2>
      <p class="hint">Every push to <code>main</code> builds the site and publishes the <code>hosting</code> branch; these pull it here. Settings, setups, uploads and the docs edits are never touched.</p>
      <form method="post" style="margin-top:12px"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
        <div class="row" style="margin-bottom:10px"><button class="ok" name="act" value="update_api" data-busy="Updating the API">Update API</button><span class="hint">API: <?= $fmt($inst['api'] ?? null) ?></span></div>
        <div class="row"><button class="ok" name="act" value="update_site" data-busy="Updating the site" <?= cfg('site_root') ? '' : 'disabled' ?>>Update site</button><span class="hint">Site: <?= cfg('site_root') ? $fmt($inst['site'] ?? null) . ' → ' . h((string) cfg('site_root')) : 'set site_root in config.php' ?></span></div>
      </form></div>

  <?php elseif ($tab === 'account'): ?>
    <h1>Account</h1><p class="sub">All admins share one password. Telegram alerts go to every admin id listed.</p>
    <div class="grid g2" style="align-items:start">
      <form method="post" class="card"><h2>Telegram bot</h2><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="telegram">
        <p class="hint">New setups arrive in Telegram with their screenshots, the file and <b>Approve / Reject</b> buttons. The bot also takes commands: /pending, /theme, /push, /banner, /update, /stats.</p>
        <ol class="hint" style="padding-left:18px"><li>In Telegram, message <b>@BotFather</b> → <code>/newbot</code> → copy the token.</li><li>Each admin opens the new bot and sends <code>/id</code>; it replies with their user id.</li><li>Paste the token and the ids here, then Save.</li></ol>
        <label>Bot token <?= $tg['token'] ? '(saved · leave empty to keep)' : '' ?></label><input type="password" name="token" placeholder="<?= $tg['token'] ? '••••••••' : '123456789:AA…' ?>" autocomplete="off">
        <label>Admin user ids (one per line)</label><textarea name="admins" placeholder="123456789"><?= h(implode("\n", $tg['admins'])) ?></textarea>
        <p class="row" style="margin-top:14px"><button class="ok" data-busy="Connecting the bot">Save & connect</button><button name="test" value="1" data-busy="Connecting and sending a test">Save & send test</button></p>
        <p class="hint">Status: <?= $tg['token'] ? 'connected · ' . count($tg['admins']) . ' admin(s)' : 'off' ?></p></form>
      <form method="post" class="card"><h2>Change password</h2><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="act" value="password">
        <label>Current password</label><input type="password" name="current" required autocomplete="current-password">
        <label>New password (12+ characters)</label><input type="password" name="new" minlength="12" required autocomplete="new-password">
        <label>New password again</label><input type="password" name="again" minlength="12" required autocomplete="new-password">
        <p style="margin-top:14px"><button class="ok">Change</button></p>
        <p class="hint">Tell the other admins the new one. Sessions end after 2 hours idle.</p></form>
    </div>
  <?php endif; ?>
  </main>
</div>
<script>
(function () {
  // Live preview of the push
  var f = document.querySelector('[data-push-form]');
  if (f) {
    var q = function (s) { return f.querySelectorAll(s); };
    var val = function (n) { var e = f.querySelector('[data-pv="' + n + '"]'); return e ? e.value.trim() : ''; };
    var upd = function () {
      var d = (f.querySelector('input[name=display]:checked') || {}).value;
      f.querySelector('[data-pv-noti]').hidden = d === 'dialog';
      f.querySelector('[data-pv-dlg]').hidden = d === 'notification';
      q('[data-o=title]').forEach(function (e) { e.textContent = val('title') || 'Title'; });
      q('[data-o=body]').forEach(function (e) { e.textContent = val('body'); });
      q('[data-o=button]').forEach(function (e) { e.textContent = val('button') || 'Update'; });
      var ul = f.querySelector('[data-o=changelog]'); ul.innerHTML = '';
      val('changelog').split('\n').filter(Boolean).forEach(function (l) { var li = document.createElement('li'); li.textContent = l; ul.appendChild(li); });
      var img = f.querySelector('[data-o=image]'); var u = val('image'); img.hidden = !/^https:\/\//.test(u); if (!img.hidden) img.src = u;
      var test = f.querySelector('#s-token').checked;
      f.querySelector('[data-token]').hidden = !test;
      f.querySelector('[data-token-input]').required = test;
      var b = f.querySelector('[data-send]'); b.textContent = test ? 'Send to that device' : 'Send to everyone';
      f.querySelector('[data-tap-url]').hidden = f.querySelector('[data-tap]').value !== 'url';
    };
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
    f.addEventListener('submit', function (e) {
      if (!f.querySelector('#s-token').checked && !confirm('Send this to everyone who has Orion?')) e.preventDefault();
    });
    var tok = f.querySelector('[data-token-input]');
    tok.value = localStorage.getItem('orion-admin-token') || '';
    tok.addEventListener('change', function () { localStorage.setItem('orion-admin-token', tok.value.trim()); });
  }
  // Filter live setups
  var flt = document.querySelector('[data-filter]');
  if (flt) flt.addEventListener('input', function () {
    var t = flt.value.toLowerCase();
    document.querySelectorAll('#live [data-item]').forEach(function (el) { el.hidden = t && el.dataset.item.indexOf(t) < 0; });
  });
  // Browser notifications for new setups, while any admin page is open
  var btn = document.querySelector('[data-notify-on]'), st = document.querySelector('[data-notify-state]');
  var can = 'Notification' in window;
  var show = function () { if (st) st.textContent = !can ? 'Not supported in this browser.' : Notification.permission === 'granted' ? 'On for this browser.' : Notification.permission === 'denied' ? 'Blocked: allow notifications for this site in the browser settings.' : ''; if (btn) btn.hidden = can && Notification.permission === 'granted'; };
  if (btn) btn.addEventListener('click', function () { if (can) Notification.requestPermission().then(show); });
  show();
  if (can && Notification.permission === 'granted') {
    var seen = +(localStorage.getItem('orion-admin-newest') || 0);
    var poll = function () {
      fetch('admin.php?poll=1', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.newest > seen) {
          if (seen) { var n = new Notification('New Orion setup waiting', { body: d.pending + ' setup(s) waiting for review. Tap to review.', tag: 'orion-setups' }); n.onclick = function () { window.focus(); location.href = 'admin.php?tab=setups'; }; }
          seen = d.newest; localStorage.setItem('orion-admin-newest', String(seen));
        }
      }).catch(function () {});
    };
    poll(); setInterval(poll, 60000);
  }
})();
</script>
<div class="busy" hidden data-busy-box role="alertdialog" aria-live="assertive"><div class="box"><div class="spin"></div><b data-busy-title>Working…</b><p data-busy-step>Please keep this page open.</p><div class="bar"><i></i></div></div></div>
<script>
(function () {
  // A loading dialog for slow actions (updates, sends), shown on submit with what is happening.
  var box = document.querySelector('[data-busy-box]');
  if (!box) return;
  var steps = {
    update: ['Asking GitHub for the latest build…', 'Comparing every file with what is here…', 'Downloading only the changed files…', 'Putting the new files in place…', 'Almost done…'],
    other: ['Working…', 'Still working…']
  };
  var clicked = null;
  document.addEventListener('click', function (e) { var b = e.target.closest('button[data-busy]'); clicked = b || clicked; }, true);
  document.addEventListener('submit', function (e) {
    var b = e.submitter || clicked;
    clicked = null;
    if (!b || !b.dataset.busy) return;
    // Runs after other submit handlers (the "send to everyone?" confirm), only if the submit goes ahead.
    setTimeout(function () {
      if (e.defaultPrevented) return;
      var list = /update/i.test(b.value || '') ? steps.update : steps.other;
      box.querySelector('[data-busy-title]').textContent = b.dataset.busy + '…';
      var i = 0, step = box.querySelector('[data-busy-step]');
      step.textContent = list[0] + ' Please keep this page open.';
      box.hidden = false;
      var t = setInterval(function () { i = Math.min(i + 1, list.length - 1); step.textContent = list[i]; if (i === list.length - 1) clearInterval(t); }, 2600);
    }, 0);
  });
  window.addEventListener('pageshow', function () { box.hidden = true; });
})();
</script>
<?php endif; ?>
</body>
</html>
