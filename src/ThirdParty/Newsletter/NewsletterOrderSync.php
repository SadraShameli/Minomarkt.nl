<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Bootable;
use App\Customer\Customer;
use App\Customer\Preferences;
use App\Order\OrderHook;
use App\Order\OrderStatus;

final class NewsletterOrderSync implements Bootable
{
    private const FLUSH_PRIORITY = 100;

    /**
     * @var array<int, true>
     */
    private static array $queuedUserIds = [];

    public function boot(): void
    {
        foreach (OrderHook::handedOver() as $hook) {
            add_action($hook->value, [$this, 'queueHandedOver'], 30, 2);
        }
    }

    public function queueHandedOver(int $orderId, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        $userId = (int) $order->get_customer_id();
        if ($userId <= 0 || isset(self::$queuedUserIds[$userId])) {
            return;
        }

        if (!NewsletterProviderResolver::isAvailable() || !self::hasConsent($userId)) {
            return;
        }

        if (self::$queuedUserIds === []) {
            add_action('shutdown', [$this, 'flush'], self::FLUSH_PRIORITY);
        }

        self::$queuedUserIds[$userId] = true;
    }

    public function flush(): void
    {
        $provider = NewsletterProviderResolver::make();
        if ($provider === null || self::$queuedUserIds === []) {
            return;
        }

        self::finishResponse();

        foreach (array_keys(self::$queuedUserIds) as $userId) {
            try {
                $contact = self::contactFor($userId);
                if ($contact !== null) {
                    $provider->updateContact($contact);
                }
            } catch (\Throwable $e) {
                error_log(sprintf('[Mino Newsletter] Contact sync for user %d failed: %s', $userId, $e->getMessage()));
            }
        }
    }

    private static function hasConsent(int $userId): bool
    {
        if (!Preferences::loadFor($userId)->newsletter) {
            return false;
        }

        $consentAt = get_user_meta($userId, Preferences::META_NEWSLETTER_CONSENT_AT, true);

        return is_string($consentAt) && $consentAt !== '';
    }

    private static function contactFor(int $userId): ?NewsletterContact
    {
        $customer = Customer::for($userId);
        $email = $customer?->email() ?? '';
        if ($customer === null || $email === '') {
            return null;
        }

        $result = wc_get_orders([
            'customer_id' => $userId,
            'status' => OrderStatus::handedOverValues(),
            'orderby' => 'date',
            'order' => 'DESC',
            'limit' => 1,
            'paginate' => true,
        ]);
        if (!$result instanceof \stdClass) {
            return null;
        }

        $orders = $result->orders ?? null;
        $latest = is_array($orders) ? reset($orders) : null;
        $total = $result->total ?? null;

        return new NewsletterContact(
            email: $email,
            firstName: $customer->firstName(),
            lastOrderAt: $latest instanceof \WC_Order ? self::createdAt($latest) : null,
            orderCount: is_numeric($total) ? (int) $total : null,
        );
    }

    private static function createdAt(\WC_Order $order): ?\DateTimeImmutable
    {
        $created = $order->get_date_created();

        return $created === null ? null : \DateTimeImmutable::createFromInterface($created)->setTimezone(wp_timezone());
    }

    private static function finishResponse(): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
    }
}
