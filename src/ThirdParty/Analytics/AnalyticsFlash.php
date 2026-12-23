<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Core\Bootable;
use App\Core\Content\PostType;
use App\Core\WooContext;

final class AnalyticsFlash implements Bootable
{
    public const string COOKIE = 'mino_analytics_flash';

    public const string REORDERED_HOOK = 'mino_order_repeated';

    private const string SESSION_REORDERED = 'mino_analytics_reordered';

    private const string SEPARATOR = ',';

    private const string REVIEW_COMMENT_TYPE = 'review';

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
        add_action(self::REORDERED_HOOK, [$this, 'reordered']);
    }

    /**
     * @param array<string, int> $lines
     */
    public function reordered(array $lines): void
    {
        if ($lines !== [] && $this->flash(FlashEvent::AddToCart)) {
            WooContext::session()?->set(self::SESSION_REORDERED, $lines);
        }
    }

    public static function takeReordered(\WC_Cart $cart): ?Ga4Items
    {
        $session = WooContext::session();
        $lines = $session?->get(self::SESSION_REORDERED);
        if (!is_array($lines)) {
            return null;
        }
        $session->set(self::SESSION_REORDERED, null);

        return Ga4Items::addedToCart($cart, array_filter($lines, is_int(...)));
    }

    public function signedUp(): void
    {
        if (!user_can(get_current_user_id(), self::STAFF_CAPABILITY)) {
            $this->flash(FlashEvent::SignUp);
        }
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
        if (
            $approved === self::SPAM
            || !$comment instanceof \WP_Comment
            || (int) $comment->comment_parent !== 0
            || $comment->comment_type !== self::REVIEW_COMMENT_TYPE
            || get_post_type((int) $comment->comment_post_ID) !== PostType::Product->value
            || user_can((int) $comment->user_id, self::STAFF_CAPABILITY)
        ) {
            return;
        }

        $this->flash(FlashEvent::ReviewSubmit);
    }

    private function flash(FlashEvent $event): bool
    {
        if (ConsentChoice::ofVisitor()->refuses(ConsentKind::Statistics) || headers_sent()) {
            return false;
        }

        $this->events[] = $event;

        return setcookie(self::COOKIE, implode(self::SEPARATOR, array_map(static fn (FlashEvent $flashed): string => $flashed->value, $this->events)), [
            'expires' => time() + self::LIFETIME_SECONDS,
            'path' => '/',
            'secure' => is_ssl(),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }
}
