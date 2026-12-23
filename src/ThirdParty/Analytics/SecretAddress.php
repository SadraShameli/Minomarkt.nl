<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Bootable;
use App\ThirdParty\Account\AccountLink;
use App\ThirdParty\Newsletter\NewsletterReference;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOptOut;

final class SecretAddress implements Bootable
{
    private const int BEFORE_LINKS = 0;

    private const array SHARED_PARAMETERS = ['key', 'id', 'login', 'email', 'token', 'rm_key', 'rm_token', '_wpnonce'];

    public function boot(): void
    {
        add_action('wp_head', [$this, 'keepFromNextPage'], self::BEFORE_LINKS);
    }

    public function keepFromNextPage(): void
    {
        if (array_intersect_key($_GET, array_flip(self::parameters())) !== []) {
            echo '<meta name="referrer" content="strict-origin">', PHP_EOL;
        }
    }

    /**
     * @return list<string>
     */
    public static function parameters(): array
    {
        return [
            ...self::SHARED_PARAMETERS,
            ...array_column(AccountLink::cases(), 'value'),
            NewsletterReference::PARAMETER,
            ReviewRequestOptOut::QUERY_ARG,
        ];
    }
}
