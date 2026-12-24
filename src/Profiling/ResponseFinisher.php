<?php

declare(strict_types=1);

namespace App\Profiling;

final class ResponseFinisher
{
    public static function finish(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }

        foreach (['fastcgi_finish_request', 'litespeed_finish_request'] as $finish) {
            if (function_exists($finish)) {
                $finish();

                return;
            }
        }
    }
}
