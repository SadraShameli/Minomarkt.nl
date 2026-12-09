<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Customer\GeneratedPassword;

final class AccountPasswordContext
{
    private const string SETUP_REQUEST = 'wc-resend-set-password';

    /** @return array{initial: bool, setupUrl: string} */
    public static function build(int $userId): array
    {
        $initial = GeneratedPassword::isPending($userId);

        return [
            'initial' => $initial,
            'setupUrl' => $userId > 0 ? wp_nonce_url(add_query_arg(self::SETUP_REQUEST, '1', wc_get_page_permalink('myaccount')), self::SETUP_REQUEST) : '',
        ];
    }
}
