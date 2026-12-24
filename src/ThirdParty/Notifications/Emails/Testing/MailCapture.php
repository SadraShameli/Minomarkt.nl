<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final class MailCapture
{
    /**
     * @param \Closure(): mixed $send
     * @return list<CapturedMail>
     */
    public static function during(\Closure $send): array
    {
        $mails = [];
        $capture = static function (mixed $result, array $args) use (&$mails): bool {
            $mails[] = CapturedMail::fromArgs($args);

            return true;
        };
        $blockRequest = static fn (): \WP_Error => new \WP_Error('mino_mail_test', 'External requests are blocked while test mails are made.');

        add_filter('pre_wp_mail', $capture, PHP_INT_MAX, 2);
        add_filter('pre_http_request', $blockRequest, PHP_INT_MAX);

        try {
            $send();
        } finally {
            remove_filter('pre_wp_mail', $capture, PHP_INT_MAX);
            remove_filter('pre_http_request', $blockRequest, PHP_INT_MAX);
        }

        return $mails;
    }
}
