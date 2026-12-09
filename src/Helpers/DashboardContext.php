<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Customer\Customer;
use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Account\GuestOrderClaim;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Account\Sections\OrderDetailSection;
use App\ThirdParty\Account\Sections\LoyaltySection;
use App\ThirdParty\Account\Sections\OrdersSection;
use App\ThirdParty\Account\Sections\PreferencesSection;
use App\ThirdParty\Account\Sections\WishlistSection;
use App\ThirdParty\Account\Reorder;
use App\ThirdParty\Checkout\OrderStatuses;

final class DashboardContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(): array
    {
        $userId = get_current_user_id();
        if ($userId === 0) {
            return self::guest();
        }

        $user = get_user_by('id', $userId);
        if (!$user instanceof \WP_User) {
            return self::guest();
        }

        $myAccount = (string) wc_get_page_permalink('myaccount');

        return [
            'isAuthenticated' => true,
            'user' => [
                'firstName' => (string) $user->first_name,
                'lastName' => (string) $user->last_name,
                'email' => (string) $user->user_email,
                'displayName' => self::greetName($user),
                'memberSince' => (string) wp_date('F Y', (int) strtotime($user->user_registered)),
            ],
            'nextPickup' => self::nextPickup($userId, $myAccount),
            'recentOrders' => self::recentOrders($userId, $myAccount),
            'addresses' => AddressSection::getAddresses($userId),
            'preferences' => PreferencesSection::getPreferences($userId),
            'stats' => self::stats($userId),
            'loyalty' => LoyaltySummary::forUser($userId)->toArray(),
            'guestClaim' => self::guestClaim($userId),
            'endpoints' => [
                'dashboard' => trailingslashit($myAccount),
                'orderTracking' => trailingslashit($myAccount) . OrdersSection::SLUG . '/',
                'addressBook' => trailingslashit($myAccount) . AddressSection::SLUG . '/',
                'preferences' => trailingslashit($myAccount) . PreferencesSection::SLUG . '/',
                'loyalty' => LoyaltySection::url(),
                'wishlist' => trailingslashit($myAccount) . WishlistSection::SLUG . '/',
                'editAccount' => trailingslashit($myAccount) . \App\ThirdParty\Account\Sections\AccountEditSection::SLUG . '/',
                'logout' => wc_logout_url($myAccount),
                'reorderBase' => admin_url('admin-post.php?action=' . Reorder::ACTION),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function guest(): array
    {
        return [
            'isAuthenticated' => false,
            'user' => null,
            'nextPickup' => null,
            'recentOrders' => [],
            'addresses' => [],
            'preferences' => PreferencesSection::defaults(),
            'stats' => ['totalOrders' => 0, 'wishlistCount' => 0],
            'loyalty' => LoyaltySummary::disabled()->toArray(),
            'endpoints' => [],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function nextPickup(int $userId, string $myAccount): ?array
    {
        $orders = wc_get_orders([
            'customer_id' => $userId,
            'limit' => 25,
            'status' => OrderStatus::activeValues(),
            'orderby' => 'date',
            'order' => 'DESC',
        ]);

        if (!is_array($orders) || $orders === []) {
            return null;
        }

        $now = current_time('timestamp');
        $chosen = null;
        $chosenStart = PHP_INT_MAX;

        foreach ($orders as $order) {
            $o = Order::from($order);
            $start = $o->slotStart();
            if ($start === null) {
                continue;
            }

            $startTs = $start->getTimestamp();
            if ($startTs < $now - 4 * HOUR_IN_SECONDS) {
                continue;
            }

            if ($startTs < $chosenStart) {
                $chosenStart = $startTs;
                $chosen = $o;
            }
        }

        if ($chosen === null) {
            return null;
        }

        $startObj = $chosen->slotStart();
        $endObj = $chosen->slotEnd();

        $dateLabel = $startObj ? (string) wp_date('l j F', $startObj->getTimestamp()) : '';
        $timeRange = $chosen->slotShortLabel();

        $hoursRemaining = $startObj
            ? max(0, (int) round(($startObj->getTimestamp() - $now) / HOUR_IN_SECONDS))
            : 0;

        return [
            'orderId' => $chosen->id(),
            'orderNumber' => $chosen->number(),
            'statusKey' => 'wc-' . $chosen->status(),
            'statusLabel' => $chosen->statusLabel(),
            'dateLabel' => $dateLabel,
            'timeRange' => $timeRange,
            'hoursRemaining' => $hoursRemaining,
            'isToday' => $startObj && wp_date('Y-m-d', $startObj->getTimestamp()) === wp_date('Y-m-d', $now),
            'trackUrl' => OrderDetailSection::urlFor($chosen->id()),
            'collectorName' => $chosen->collectorName(),
            'itemsCount' => (int) $chosen->wc()->get_item_count(),
            'totalHtml' => $chosen->formattedTotal(),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private static function recentOrders(int $userId, string $myAccount): array
    {
        $orders = wc_get_orders([
            'customer_id' => $userId,
            'limit' => 5,
            'orderby' => 'date',
            'order' => 'DESC',
        ]);

        if (!is_array($orders)) {
            return [];
        }

        $items = [];
        foreach ($orders as $order) {
            $items[] = OrderSummary::fromOrder($order)->toDashboardArray();
        }

        return $items;
    }

    /**
     * @return array{totalOrders: int, wishlistCount: int}
     */
    private static function stats(int $userId): array
    {
        $count = (int) wc_get_customer_order_count($userId);

        return [
            'totalOrders' => $count,
            'wishlistCount' => count(Customer::for($userId)?->wishlist()->productIds ?? []),
        ];
    }

    /**
     * @return array{count: int, action: string, field: string, nonce: string}
     */
    private static function guestClaim(int $userId): array
    {
        return [
            'count' => count(GuestOrderClaim::pendingFor($userId)),
            'action' => admin_url('admin-post.php'),
            'field' => GuestOrderClaim::ACTION,
            'nonce' => wp_create_nonce(GuestOrderClaim::ACTION),
        ];
    }

    private static function greetName(\WP_User $user): string
    {
        if ($user->first_name !== '') {
            return (string) $user->first_name;
        }
        if ($user->display_name !== '') {
            return (string) $user->display_name;
        }

        return (string) explode('@', (string) $user->user_email)[0];
    }

    /**
     * @return array<string, string>
     */
    public static function statusTimeline(): array
    {
        return OrderStatuses::customerTimeline();
    }
}
