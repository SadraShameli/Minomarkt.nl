<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Bootable;

final class AnalyticsFlash implements Bootable
{
    private const string COOKIE = 'mino_analytics_flash';

    private const string SEPARATOR = ',';

    private const string REVIEW_POST_TYPE = 'product';

    private const string SPAM = 'spam';

    private const string STAFF_CAPABILITY = 'manage_woocommerce';

    private const int LIFETIME_SECONDS = 120;

    /** @var list<FlashEvent> */
    private array $events = [];

    public function boot(): void
    {
        add_action('woocommerce_created_customer', [$this, 'signedUp']);
        add_action('set_logged_in_cookie', [$this, 'loggedIn'], 10, 4);
        add_action('comment_post', [$this, 'reviewed'], 10, 2);
    }

    public function signedUp(): void
    {
        $this->flash(FlashEvent::SignUp);
    }

    public function loggedIn(string $cookie, int $expire, int $expiration, int $userId): void
    {
        if (get_current_user_id() === 0 && !user_can($userId, self::STAFF_CAPABILITY)) {
            $this->flash(FlashEvent::Login);
        }
    }

    public function reviewed(int $commentId, int|string $approved): void
    {
        $comment = get_comment($commentId);
        if ($approved === self::SPAM || !$comment instanceof \WP_Comment || get_post_type((int) $comment->comment_post_ID) !== self::REVIEW_POST_TYPE) {
            return;
        }

        $this->flash(FlashEvent::ReviewSubmit);
    }

    private function flash(FlashEvent $event): void
    {
        if (!AnalyticsConsent::granted() || headers_sent()) {
            return;
        }

        $this->events[] = $event;
        setcookie(self::COOKIE, implode(self::SEPARATOR, array_map(static fn (FlashEvent $flashed): string => $flashed->value, $this->events)), [
            'expires' => time() + self::LIFETIME_SECONDS,
            'path' => '/',
            'secure' => is_ssl(),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }
}
