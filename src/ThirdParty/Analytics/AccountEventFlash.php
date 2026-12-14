<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Bootable;

final class AccountEventFlash implements Bootable
{
    private const string COOKIE = 'mino_account_event';

    private const string SEPARATOR = ',';

    private const int LIFETIME_SECONDS = 120;

    /** @var list<AccountEvent> */
    private array $events = [];

    public function boot(): void
    {
        add_action('woocommerce_created_customer', [$this, 'signedUp']);
        add_action('set_logged_in_cookie', [$this, 'loggedIn']);
    }

    public function signedUp(): void
    {
        $this->flash(AccountEvent::SignUp);
    }

    public function loggedIn(): void
    {
        if (get_current_user_id() === 0) {
            $this->flash(AccountEvent::Login);
        }
    }

    private function flash(AccountEvent $event): void
    {
        if (!AnalyticsConsent::granted() || headers_sent()) {
            return;
        }

        $this->events[] = $event;
        setcookie(self::COOKIE, implode(self::SEPARATOR, array_map(static fn (AccountEvent $flashed): string => $flashed->value, $this->events)), [
            'expires' => time() + self::LIFETIME_SECONDS,
            'path' => '/',
            'secure' => is_ssl(),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }
}
