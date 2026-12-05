<?php
/*
 * tg.php → the Telegram bot's webhook (set from admin.php → Account → Telegram bot).
 * Only Telegram (secret header) can call it, and only the admin ids listed can use it.
 * Buttons: ap:/rj:/td:<setup id> approve, reject, take down · th:<theme> · ps:<draft> / px:<draft> push.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

$t = tg_settings();
if ($t['token'] === '' || !hash_equals($t['secret'], (string) ($_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? ''))) {
    http_response_code(403);
    exit;
}
$u = json_decode((string) file_get_contents('php://input'), true) ?: [];

// Answer Telegram at once (it retries slow webhooks); the work runs after.
http_response_code(200);
header('Content-Type: application/json');
echo '{}';
if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
elseif (function_exists('litespeed_finish_request')) litespeed_finish_request();
@set_time_limit(300);

$isAdmin = fn(int $id) => in_array($id, $t['admins'], true);
$say = fn(int $chat, string $text, array $extra = []) => tg_api('sendMessage', ['chat_id' => $chat, 'text' => $text, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true] + $extra);

/* ---------- Buttons ---------- */
if (isset($u['callback_query'])) {
    $q = $u['callback_query'];
    $from = (int) ($q['from']['id'] ?? 0);
    $who = tg_esc(trim(($q['from']['first_name'] ?? '') . ' ' . ($q['from']['last_name'] ?? '')) ?: 'an admin');
    $data = (string) ($q['data'] ?? '');
    $chat = (int) ($q['message']['chat']['id'] ?? 0);
    $mid = (int) ($q['message']['message_id'] ?? 0);
    if (!$isAdmin($from)) { tg_api('answerCallbackQuery', ['callback_query_id' => $q['id'], 'text' => 'Not an admin.']); exit; }
    [$kind, $arg] = array_pad(explode(':', $data, 2), 2, '');
    $result = '';
    if ($kind === 'pg') {
        [$text, $kb] = pending_page((int) $arg);
        tg_api('editMessageText', ['chat_id' => $chat, 'message_id' => $mid, 'text' => $text, 'parse_mode' => 'HTML', 'reply_markup' => $kb]);
        tg_api('answerCallbackQuery', ['callback_query_id' => $q['id']]);
        exit;
    }
    if ($kind === 'vw') {
        $found = preg_match('/^[a-f0-9]{12}$/', $arg) ? find_setup($arg) : null;
        tg_api('answerCallbackQuery', ['callback_query_id' => $q['id'], 'text' => $found && $found[0] === dir_pending() ? 'Opening…' : 'Already handled.']);
        if ($found && $found[0] === dir_pending()) notify_admin_chat($chat, $found[1]);
        exit;
    }
    if (in_array($kind, ['ap', 'rj', 'td'], true)) {
        $found = preg_match('/^[a-f0-9]{12}$/', $arg) ? find_setup($arg) : null;
        $result = $found ? setup_decide(['ap' => 'approve', 'rj' => 'reject', 'td' => 'remove'][$kind], $found[1]) : 'Already handled (it is no longer there).';
        $icon = ['ap' => '✅', 'rj' => '🗑', 'td' => '⬇️'][$kind];
        $orig = (string) ($q['message']['caption'] ?? $q['message']['text'] ?? '');
        $line = "\n\n$icon " . tg_esc($result) . " — $who";
        $field = isset($q['message']['caption']) ? 'editMessageCaption' : 'editMessageText';
        tg_api($field, ['chat_id' => $chat, 'message_id' => $mid, ($field === 'editMessageCaption' ? 'caption' : 'text') => tg_esc($orig) . $line, 'parse_mode' => 'HTML']);
    } elseif ($kind === 'th' && array_key_exists($arg, SITE_FESTIVALS)) {
        save_site_settings(['festival' => $arg] + site_settings());
        $result = 'Site theme: ' . SITE_FESTIVALS[$arg];
        tg_api('editMessageText', ['chat_id' => $chat, 'message_id' => $mid, 'text' => "🎨 $result (by $who). Visitors see it within a few minutes.", 'parse_mode' => 'HTML']);
    } elseif ($kind === 'ps' || $kind === 'px') {
        $drafts = data_read('tg-drafts.json');
        $d = $drafts[$arg] ?? null;
        unset($drafts[$arg]);
        data_write('tg-drafts.json', $drafts);
        if (!$d) { $result = 'That draft is gone (already sent or cancelled).'; }
        elseif ($kind === 'px') { $result = 'Cancelled.'; }
        else {
            try {
                fcm_send(['topic' => 'updates'], $d);
                $log = data_read('push-log.json');
                array_unshift($log, ['at' => date('c'), 'to' => 'topic updates (Telegram)', 'title' => $d['title'], 'body' => $d['body'], 'display' => $d['display'], 'versions' => 'all', 'id' => '']);
                data_write('push-log.json', array_slice($log, 0, 60));
                $result = 'Sent to everyone. Phones get it within a minute or two.';
            } catch (Throwable $e) { $result = 'Not sent: ' . $e->getMessage(); }
        }
        tg_api('editMessageText', ['chat_id' => $chat, 'message_id' => $mid, 'text' => tg_esc((string) ($q['message']['text'] ?? '')) . "\n\n📣 " . tg_esc($result) . " — $who", 'parse_mode' => 'HTML']);
    }
    tg_api('answerCallbackQuery', ['callback_query_id' => $q['id'], 'text' => mb_substr($result ?: 'Done', 0, 190)]);
    exit;
}

/* ---------- Commands ---------- */
$m = $u['message'] ?? null;
if (!$m) exit;
$chat = (int) ($m['chat']['id'] ?? 0);
$from = (int) ($m['from']['id'] ?? 0);
$text = trim((string) ($m['text'] ?? ''));
if (!preg_match('#^/([a-z]+)(?:@\w+)?\s*(.*)$#s', $text, $mm)) {
    if ($isAdmin($from)) $say($chat, 'Send /help to see what I can do.');
    exit;
}
[$cmd, $arg] = [$mm[1], trim($mm[2])];

if ($cmd === 'id' || $cmd === 'start') {
    $say($chat, "Your Telegram user id: <code>$from</code>" . ($isAdmin($from) ? "\nYou're an admin. Send /help." : "\nAsk an Orion admin to add it in admin.php → Account → Telegram bot."));
    exit;
}
if (!$isAdmin($from)) { $say($chat, 'This bot is for Orion admins only.'); exit; }

switch ($cmd) {
    case 'help':
        $say($chat, "<b>Orion admin bot</b>\n"
            . "New setups arrive here by themselves, with Approve / Reject.\n\n"
            . "/pending — setups waiting\n/live — latest live setups (take down)\n/stats — counts, theme, versions\n"
            . "/theme — pick the festive theme\n/push Title | message | new thing; another — send an update notification (you confirm first)\n"
            . "/banner text — docs banner (<code>/banner off</code> removes it)\n/update api · /update site — pull the latest from GitHub\n/id — your user id");
        break;

    case 'pending':
        [$text, $kb] = pending_page(0);
        $say($chat, $text, $kb ? ['reply_markup' => $kb] : []);
        break;

    case 'live':
        $list = array_slice(array_keys(setup_files(dir_files())), 0, 10);
        if (!$list) { $say($chat, 'Nothing live yet.'); break; }
        foreach ($list as $n) {
            $l = listing_of(dir_files() . "/$n");
            $id = preg_match('/--([a-f0-9]{12})\./', $n, $x) ? $x[1] : '';
            $say($chat, '<b>' . tg_esc((string) ($l['title'] ?? $n)) . '</b> by @' . tg_esc((string) ($l['author'] ?? '?')),
                ['reply_markup' => ['inline_keyboard' => [[['text' => '⬇️ Take down', 'callback_data' => "td:$id"]]]]]);
        }
        break;

    case 'stats':
        $inst = installed_version();
        $log = data_read('push-log.json');
        $say($chat, "📊 <b>Orion</b>\nWaiting: " . count(setup_files(dir_pending())) . "\nLive: " . count(setup_files(dir_files()))
            . "\nTheme: " . tg_esc(SITE_FESTIVALS[site_settings()['festival']])
            . "\nPushes sent: " . count($log) . ($log ? ' (last: ' . tg_esc((string) $log[0]['title']) . ')' : '')
            . "\nFirebase: " . (fcm_key() ? 'connected' : 'no key yet')
            . "\nAPI: " . tg_esc(substr((string) ($inst['api']['commit'] ?? 'never'), 0, 7)) . ' · Site: ' . tg_esc(substr((string) ($inst['site']['commit'] ?? 'never'), 0, 7)));
        break;

    case 'theme':
        $rows = [];
        $cur = site_settings()['festival'];
        foreach (SITE_FESTIVALS as $id => $label) $rows[] = [['text' => ($id === $cur ? '● ' : '') . $label, 'callback_data' => "th:$id"]];
        $say($chat, 'Pick the site theme:', ['reply_markup' => ['inline_keyboard' => $rows]]);
        break;

    case 'push':
        $parts = array_map('trim', explode('|', $arg, 3));
        if ($parts[0] === '') { $say($chat, "Use: <code>/push Title | message | new thing; another</code>\nFor pictures, video or version targeting use admin.php → Notifications."); break; }
        $changelog = array_values(array_filter(array_map('trim', explode(';', $parts[2] ?? ''))));
        $d = ['type' => 'update', 'update_id' => 'u' . time(), 'display' => 'both', 'title' => mb_substr($parts[0], 0, 120), 'body' => mb_substr($parts[1] ?? '', 0, 600),
            'changelog' => $changelog ? json_encode($changelog, JSON_UNESCAPED_UNICODE) : ''];
        $drafts = array_slice(data_read('tg-drafts.json'), -20, null, true);
        $key = bin2hex(random_bytes(6));
        $drafts[$key] = $d;
        data_write('tg-drafts.json', $drafts);
        $say($chat, "📣 Send this to everyone with Orion?\n\n<b>" . tg_esc($d['title']) . '</b>' . ($d['body'] ? "\n" . tg_esc($d['body']) : '')
            . ($changelog ? "\n• " . implode("\n• ", array_map('tg_esc', $changelog)) : ''),
            ['reply_markup' => ['inline_keyboard' => [[['text' => '✅ Send to everyone', 'callback_data' => "ps:$key"], ['text' => 'Cancel', 'callback_data' => "px:$key"]]]]]);
        break;

    case 'banner':
        $docs = data_read('docs.json');
        $off = $arg === '' || strtolower($arg) === 'off';
        $docs['banner'] = ['text' => $off ? '' : mb_substr($arg, 0, 2000), 'tone' => $docs['banner']['tone'] ?? 'info'];
        $docs['updated'] = date('c');
        data_write('docs.json', $docs);
        $say($chat, $off ? 'Docs banner removed.' : 'Docs banner set. It shows on /docs within a couple of minutes.');
        break;

    case 'update':
        if (!in_array($arg, ['api', 'site'], true)) { $say($chat, 'Use <code>/update api</code> or <code>/update site</code>.'); break; }
        $say($chat, "Updating the $arg from GitHub…");
        $say($chat, tg_esc(run_update($arg)));
        break;

    default:
        $say($chat, 'Unknown command. Send /help.');
}

/** The waiting setups as buttons, 8 a page, with ◀ ▶. Returns [text, keyboard or []]. */
function pending_page(int $page): array
{
    $list = array_keys(setup_files(dir_pending()));
    if (!$list) return ['Nothing waiting. 🎉', []];
    $pages = (int) ceil(count($list) / 8);
    $page = max(0, min($page, $pages - 1));
    $rows = [];
    foreach (array_slice($list, $page * 8, 8) as $i => $n) {
        $l = listing_of(dir_pending() . "/$n");
        $id = preg_match('/--([a-f0-9]{12})\.(orion|odock)$/', $n, $m) ? $m[1] : '';
        $kind = substr($n, -6) === '.odock' ? '🎨' : '📱';
        $label = $kind . ' ' . mb_substr((string) ($l['title'] ?? $n), 0, 34) . ' · @' . mb_substr((string) ($l['author'] ?? '?'), 0, 18);
        $rows[] = [['text' => $label, 'callback_data' => "vw:$id"]];
    }
    $nav = [];
    if ($page > 0) $nav[] = ['text' => '◀ Back', 'callback_data' => 'pg:' . ($page - 1)];
    if ($pages > 1) $nav[] = ['text' => ($page + 1) . " / $pages", 'callback_data' => "pg:$page"];
    if ($page < $pages - 1) $nav[] = ['text' => 'Next ▶', 'callback_data' => 'pg:' . ($page + 1)];
    if ($nav) $rows[] = $nav;
    $rows[] = [['text' => '↻ Refresh', 'callback_data' => "pg:$page"]];
    $text = '🕓 <b>' . count($list) . ' setup' . (count($list) === 1 ? '' : 's') . " waiting</b>
Tap one to see it with Approve / Reject.
📱 .orion whole setup · 🎨 .odock look";
    return [$text, ['inline_keyboard' => $rows]];
}

/** One waiting setup to one chat (same as the automatic alert). */
function notify_admin_chat(int $chat, string $name): void
{
    $dir = dir_pending();
    $l = listing_of("$dir/$name");
    $shots = shots_for($dir, $name);
    if (count($shots) > 1) {
        $media = []; $files = [];
        foreach ($shots as $i => $s) { $media[] = ['type' => 'photo', 'media' => "attach://p$i", 'caption' => strpos($s, '.drawer.') !== false ? 'Drawer' : 'Home']; $files["p$i"] = "$dir/$s"; }
        tg_api('sendMediaGroup', ['chat_id' => $chat, 'media' => $media], $files);
    } elseif ($shots) {
        tg_api('sendPhoto', ['chat_id' => $chat], ['photo' => "$dir/{$shots[0]}"]);
    }
    tg_api('sendDocument', ['chat_id' => $chat, 'caption' => (substr($name, -6) === '.odock' ? '🎨 .odock · look only' : '📱 .orion · whole setup (a .odock is made on approve)') . "
<b>" . tg_esc((string) ($l['title'] ?? $name)) . '</b> by @' . tg_esc((string) ($l['author'] ?? '?'))
        . ($l['description'] ?? '' ? "\n" . tg_esc(mb_substr((string) $l['description'], 0, 300)) : ''), 'parse_mode' => 'HTML', 'reply_markup' => tg_setup_buttons($name)], ['document' => "$dir/$name"]);
}
