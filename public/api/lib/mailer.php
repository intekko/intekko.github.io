<?php
declare(strict_types=1);
/**
 * Письмо через SMTP (минимальный клиент, STARTTLS/SSL). $replyTo — email клиента для кнопки «Ответить».
 * При сбое $error получает шаг и причину для лога вне webroot: текст ошибки подключения или ответ сервера.
 * Туда попадают только ответы SMTP-сервера, а не отправленные команды, поэтому логин, пароль и текст заявки в лог не уходят.
 */
function smtp_send(array $c, string $to, string $subject, string $text, string $replyTo = '', ?string &$error = null): bool {
    $error = null;
    // smtp_transport = 'mail': отправка через локальную почтовую службу сервера (sendmail Plesk), без сетевого подключения.
    // Нужна, когда хостинг закрывает исходящие подключения к SMTP-портам (на hoster.kz 465 даёт таймаут).
    if (($c['smtp_transport'] ?? 'smtp') === 'mail') return mail_send($c, $to, $subject, $text, $replyTo, $error);
    $host = ($c['smtp_secure'] === 'ssl' ? 'ssl://' : '') . $c['smtp_host'];
    $fp = @stream_socket_client($host . ':' . $c['smtp_port'], $errno, $errstr, 8);
    if (!$fp) { $error = "connect {$c['smtp_host']}:{$c['smtp_port']}: [$errno] " . ($errstr ?: (error_get_last()['message'] ?? 'unknown')); return false; }
    stream_set_timeout($fp, 8);
    $last = '';
    $read = function () use ($fp, &$last) {
        $r = '';
        while (($l = fgets($fp, 515)) !== false) { $r .= $l; if (isset($l[3]) && $l[3] === ' ') break; }
        if ($r === '' && stream_get_meta_data($fp)['timed_out']) $r = '(timeout: no reply in 8 s)';
        return $last = $r;
    };
    $cmd = function (string $s, string $expect) use ($fp, $read) { fwrite($fp, $s . "\r\n"); return str_starts_with($read(), $expect); };
    $fail = function (string $step) use ($fp, &$last, &$error) {
        $error = $step . ': ' . mb_substr(trim(preg_replace('/\s+/', ' ', $last) ?? ''), 0, 300);
        @fwrite($fp, "QUIT\r\n");
        fclose($fp);
        return false;
    };
    if (!str_starts_with($read(), '220')) return $fail('greeting');
    if (!$cmd('EHLO intekko.kz', '250')) return $fail('ehlo');
    if ($c['smtp_secure'] === 'tls') {
        if (!$cmd('STARTTLS', '220')) return $fail('starttls');
        if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) { $last = error_get_last()['message'] ?? 'TLS handshake failed'; return $fail('tls'); }
        if (!$cmd('EHLO intekko.kz', '250')) return $fail('ehlo-tls');
    }
    if (!$cmd('AUTH LOGIN', '334') || !$cmd(base64_encode($c['smtp_user']), '334') || !$cmd(base64_encode($c['smtp_pass']), '235')) return $fail('auth');
    if (!$cmd("MAIL FROM:<{$c['smtp_from']}>", '250')) return $fail('mail-from');
    if (!$cmd("RCPT TO:<$to>", '25')) return $fail('rcpt-to');
    if (!$cmd('DATA', '354')) return $fail('data');
    $h = "From: INTEKKO site <{$c['smtp_from']}>\r\nTo: <$to>\r\n" . ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL) ? "Reply-To: <$replyTo>\r\n" : '') . "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nDate: " . date('r') . "\r\n";
    if (!$cmd($h . "\r\n" . chunk_split(base64_encode($text)) . "\r\n.", '250')) return $fail('send');
    $cmd('QUIT', '221');
    fclose($fp);
    return true;
}

/** Письмо через PHP mail() (локальный sendmail). Те же заголовки, что у SMTP-варианта; конверт отправителя — smtp_from. */
function mail_send(array $c, string $to, string $subject, string $text, string $replyTo = '', ?string &$error = null): bool {
    $error = null;
    $from = (string)($c['smtp_from'] ?? '');
    if (!filter_var($from, FILTER_VALIDATE_EMAIL) || !filter_var($to, FILTER_VALIDATE_EMAIL)) { $error = 'mail: invalid from/to'; return false; }
    if (!function_exists('mail')) { $error = 'mail: function mail() disabled'; return false; }
    $headers = "From: INTEKKO site <$from>\r\n"
        . ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL) ? "Reply-To: <$replyTo>\r\n" : '')
        . "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64";
    error_clear_last();
    $ok = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', chunk_split(base64_encode($text)), $headers, '-f' . $from);
    if (!$ok) $error = 'mail: ' . (error_get_last()['message'] ?? 'mail() returned false');
    return $ok;
}
