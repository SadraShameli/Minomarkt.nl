<?php

declare(strict_types=1);

(static function (): void {
    $mails = array_map(
        static fn (string $line): array => json_decode($line, true, 512, JSON_THROW_ON_ERROR),
        array_values(array_filter(array_map('trim', explode("\n", (string) stream_get_contents(STDIN))))),
    );
    $recipients = array_unique(array_column($mails, 'to'));
    if (count($recipients) !== 1 || is_email($recipients[0]) === false) {
        WP_CLI::error('A test run needs mails for exactly one valid address.');
    }

    foreach ($mails as $index => $mail) {
        $live = static fn (string $text): string => (string) preg_replace('/https?:' . preg_quote($mail['siteUrl'], '/') . '/', home_url(), $text);
        $html = $live($mail['html']);
        $fromName = static fn (string $name): string => $mail['fromName'] !== '' ? $mail['fromName'] : $name;
        $embed = static function (PHPMailer\PHPMailer\PHPMailer $mailer) use ($mail): void {
            foreach ($mail['images'] as $name => $contents) {
                $mailer->addStringEmbeddedImage((string) base64_decode($contents, true), $name, $name);
            }
        };

        add_filter('wp_mail_from_name', $fromName);
        add_action('phpmailer_init', $embed);
        $sent = wp_mail($recipients[0], $mail['subject'], $html, ['Content-Type: text/html; charset=UTF-8', ...array_map($live, $mail['headers'])]);
        remove_filter('wp_mail_from_name', $fromName);
        remove_action('phpmailer_init', $embed);

        if (!$sent) {
            WP_CLI::error(sprintf('Stopped after %d of %d: the mail server refused "%s".', $index, count($mails), $mail['subject']));
        }
        WP_CLI::log($mail['subject']);
        sleep(1);
    }

    WP_CLI::success(sprintf('%d test mails sent to %s.', count($mails), $recipients[0]));
})();
