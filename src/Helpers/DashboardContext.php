<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Customer\Customer;
use App\Order\Order;
use App\Order\OrderQuery;
use App\ThirdParty\Account\GuestOrderClaim;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Account\Sections\LoyaltySection;
use App\ThirdParty\Account\Sections\OrdersSection;
use App\ThirdParty\Account\Sections\PreferencesSection;
use App\ThirdParty\Account\Sections\WishlistSection;
use App\ThirdParty\Account\Reorder;

final class DashboardContext
{
    private const RECENT_ORDERS = 3;

    private const PICKUP_GRACE_HOURS = 4;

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
        $nextPickup = self::nextPickup($userId);

        return [
            'isAuthenticated' => true,
            'user' => [
                'firstName' => (string) $user->first_name,
                'lastName' => (string) $user->last_name,
                'email' => (string) $user->user_email,
                'displayName' => self::greetName($user),
                'memberSince' => (string) wp_date('F Y', (int) strtotime($user->user_registered)),
            ],
            'nextPickup' => $nextPickup === null ? null : OrderSummary::fromOrder($nextPickup),
            'recentOrders' => self::recentOrders($userId, $nextPickup),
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

    private static function nextPickup(int $userId): ?\WC_Order
    {
        $earliest = time() - self::PICKUP_GRACE_HOURS * HOUR_IN_SECONDS;
        $chosen = null;
        $chosenStart = PHP_INT_MAX;

        foreach (OrderQuery::activeForCustomer($userId) as $order) {
            $start = Order::from($order)->slotStart()?->getTimestamp();
            if ($start === null || $start < $earliest || $start >= $chosenStart) {
                continue;
            }

            $chosenStart = $start;
            $chosen = $order;
        }

        return $chosen;
    }

    /**
     * @return list<OrderSummary>
     */
    private static function recentOrders(int $userId, ?\WC_Order $nextPickup): array
    {
        $orders = wc_get_orders([
            'customer_id' => $userId,
            'limit' => self::RECENT_ORDERS,
            'exclude' => $nextPickup === null ? [] : [$nextPickup->get_id()],
            'orderby' => 'date',
            'order' => 'DESC',
        ]);

        $summaries = [];
        foreach (is_array($orders) ? $orders : [] as $order) {
            if ($order instanceof \WC_Order) {
                $summaries[] = OrderSummary::fromOrder($order);
            }
        }

        return $summaries;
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
}
