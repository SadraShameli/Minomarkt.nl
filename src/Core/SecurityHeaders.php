<?php

declare(strict_types=1);

namespace App\Core;

final class SecurityHeaders implements Bootable
{
    private const string TRANSPORT = 'Strict-Transport-Security: max-age=%d';

    private const int TRANSPORT_DAYS = 183;

    public function boot(): void
    {
        foreach (['send_headers', 'admin_init', 'login_init', 'rest_api_init'] as $moment) {
            add_action($moment, [$this, 'send']);
        }
    }

    public function send(): void
    {
        if (PHP_SAPI === 'cli' || headers_sent()) {
            return;
        }

        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: SAMEORIGIN');
        if (is_ssl()) {
            header(sprintf(self::TRANSPORT, self::TRANSPORT_DAYS * DAY_IN_SECONDS));
        }
    }
}
