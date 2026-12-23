<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\OrderHook;
use App\Order\OrderMeta;
use App\Order\OrderStatus;

final class OrderStatuses implements Bootable
{
    public function boot(): void
    {
        add_action('init', [$this, 'registerStatuses']);
        add_filter('wc_order_statuses', [$this, 'addToStatusList']);
        add_filter('woocommerce_valid_order_statuses_for_payment_complete', [$this, 'allowPaymentCompleteTransitions']);
        add_filter('woocommerce_order_is_paid_statuses', [$this, 'addPickupStatesAsPaid']);
        add_filter('bulk_actions-edit-shop_order', [$this, 'addBulkActions']);
        add_filter('bulk_actions-woocommerce_page_wc-orders', [$this, 'addBulkActions']);
        foreach (OrderHook::handedOver() as $hook) {
            add_action($hook->value, [$this, 'markAdminBulkClose'], 5, 2);
        }
        add_action('admin_print_styles-edit.php', [$this, 'statusStyles']);
    }

    /**
     * @return array<lowercase-string&non-falsy-string, array{label: literal-string&non-falsy-string, color: string}>
     */
    private static function statuses(): array
    {
        return [
            OrderStatus::PREPARING->wcKey() => ['label' => 'In voorbereiding', 'color' => '#f0ad4e'],
            OrderStatus::READY_PICKUP->wcKey() => ['label' => 'Klaar voor afhalen', 'color' => '#1f7a3a'],
            OrderStatus::PICKED_UP->wcKey() => ['label' => 'Opgehaald', 'color' => '#6c757d'],
            OrderStatus::NO_SHOW->wcKey() => ['label' => 'Niet opgehaald', 'color' => '#5e4d4a'],
        ];
    }

    public function registerStatuses(): void
    {
        foreach (self::statuses() as $key => $meta) {
            register_post_status($key, [
                'label' => $meta['label'],
                'public' => false,
                'exclude_from_search' => false,
                'show_in_admin_all_list' => true,
                'show_in_admin_status_list' => true,
                'label_count' => _n_noop(
                    $meta['label'] . ' <span class="count">(%s)</span>',
                    $meta['label'] . ' <span class="count">(%s)</span>',
                    'minomarkt',
                ),
            ]);
        }
    }

    /**
     * @param array<string, string> $statuses
     * @return array<string, string>
     */
    public function addToStatusList(array $statuses): array
    {
        $receivedKey = OrderStatus::RECEIVED->wcKey();
        if (isset($statuses[$receivedKey])) {
            $statuses[$receivedKey] = __('Ontvangen', 'minomarkt');
        }

        $extra = [];
        foreach (self::statuses() as $key => $meta) {
            $extra[$key] = __($meta['label'], 'minomarkt');
        }

        $position = array_search($receivedKey, array_keys($statuses), true);
        if ($position === false) {
            return $statuses + $extra;
        }

        return array_slice($statuses, 0, (int) $position + 1, true)
            + $extra
            + array_slice($statuses, (int) $position + 1, null, true);
    }

    /**
     * @param array<int, string> $statuses
     * @return array<int, string>
     */
    public function allowPaymentCompleteTransitions(array $statuses): array
    {
        return array_merge($statuses, [OrderStatus::PREPARING->value]);
    }

    /**
     * @param array<int, string> $statuses
     * @return array<int, string>
     */
    public function addPickupStatesAsPaid(array $statuses): array
    {
        return array_values(array_unique(array_merge($statuses, [
            OrderStatus::PREPARING->value,
            OrderStatus::READY_PICKUP->value,
            OrderStatus::NO_SHOW->value,
            ...OrderStatus::handedOverValues(),
        ])));
    }

    /**
     * @param array<string, string> $actions
     * @return array<string, string>
     */
    public function addBulkActions(array $actions): array
    {
        foreach (self::statuses() as $key => $meta) {
            $slug = str_replace('wc-', '', $key);
            $actions['mark_' . $slug] = sprintf(__('Markeer als %s', 'minomarkt'), $meta['label']);
        }

        return $actions;
    }

    public function markAdminBulkClose(int $orderId, ?\WC_Order $order = null): void
    {
        if (!is_admin() || !self::isHandedOverBulkRequest()) {
            return;
        }

        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        $order->update_meta_data(OrderMeta::BULK_CLOSED->value, '1');
        $order->save();
    }

    private static function isHandedOverBulkRequest(): bool
    {
        $expected = array_map(static fn (string $status): string => 'mark_' . $status, OrderStatus::handedOverValues());
        foreach (['action', 'action2'] as $field) {
            $raw = $_REQUEST[$field] ?? null;
            if (is_string($raw) && in_array(sanitize_key(wp_unslash($raw)), $expected, true)) {
                return true;
            }
        }

        return false;
    }

    public function statusStyles(): void
    {
        echo '<style>';
        foreach (self::statuses() as $key => $meta) {
            $slug = str_replace('wc-', '', $key);
            printf(
                '.order-status.status-%s{background:%s;color:#fff;}',
                esc_attr($slug),
                esc_attr($meta['color']),
            );
        }
        echo '</style>';
    }

    /**
     * @return array<string, string>
     */
    public static function customerTimeline(): array
    {
        return [
            OrderStatus::RECEIVED->wcKey() => __('Bestelling ontvangen', 'minomarkt'),
            OrderStatus::PREPARING->wcKey() => __('Wordt klaargemaakt', 'minomarkt'),
            OrderStatus::READY_PICKUP->wcKey() => __('Klaar voor afhalen', 'minomarkt'),
            OrderStatus::PICKED_UP->wcKey() => __('Opgehaald', 'minomarkt'),
        ];
    }
}
