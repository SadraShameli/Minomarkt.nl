<?php

declare(strict_types=1);

namespace App\Order;

use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;
use App\Customer\MarketingChannel;
use App\ThirdParty\Notifications\Chat\MessageRef;
use Automattic\WooCommerce\Caches\OrderCache;
use Automattic\WooCommerce\Internal\DataStores\Orders\OrdersTableDataStore;

final class Order
{
    public function __construct(private readonly \WC_Order $order)
    {
    }

    public static function from(\WC_Order $order): self
    {
        return new self($order);
    }

    public static function find(int $orderId): ?self
    {
        if ($orderId <= 0) {
            return null;
        }

        $order = wc_get_order($orderId);

        return $order instanceof \WC_Order ? new self($order) : null;
    }

    public function wc(): \WC_Order
    {
        return $this->order;
    }

    public static function findFresh(int $orderId): ?self
    {
        if ($orderId <= 0) {
            return null;
        }
        self::forget([$orderId]);

        return self::find($orderId);
    }

    /**
     * @param list<int> $orderIds
     * @return list<self>
     */
    public static function findManyFresh(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }
        self::forget($orderIds);
        $orders = array_filter(\WC_Order_Factory::get_orders($orderIds), static fn (mixed $order): bool => $order instanceof \WC_Order);

        return array_values(array_map(self::from(...), $orders));
    }

    /** @param non-empty-list<int> $orderIds */
    private static function forget(array $orderIds): void
    {
        $orders = wc_get_container()->get(OrderCache::class);
        $rows = wc_get_container()->get(OrdersTableDataStore::class);
        if (!$orders instanceof OrderCache || !$rows instanceof OrdersTableDataStore) {
            throw new OrderStateUnavailable($orderIds[0]);
        }
        wp_cache_delete_multiple($orderIds, 'posts');
        wp_cache_delete_multiple($orderIds, 'post_meta');
        wp_cache_delete_multiple(array_map(static fn (int $orderId): string => 'order-items-' . $orderId, $orderIds), 'orders');
        $rows->clear_cached_data($orderIds);
        array_walk($orderIds, static fn (int $orderId): bool => $orders->remove($orderId));
    }

    public static function requireFresh(int $orderId): self
    {
        return self::findFresh($orderId) ?? throw new OrderStateUnavailable($orderId);
    }

    public function id(): int
    {
        return (int) $this->order->get_id();
    }

    public function needsOptionStockReview(): bool
    {
        return (bool) $this->order->get_meta(OrderMeta::OPTION_STOCK_REVIEW->value);
    }

    public function number(): string
    {
        return (string) $this->order->get_order_number();
    }

    public function isViewableBy(string $orderKey, int $userId): bool
    {
        if ($orderKey !== '' && hash_equals((string) $this->order->get_order_key(), $orderKey)) {
            return true;
        }

        return $userId > 0 && (int) $this->order->get_customer_id() === $userId;
    }

    public function status(): string
    {
        return (string) $this->order->get_status();
    }

    public function orderStatus(): ?OrderStatus
    {
        return OrderStatus::tryFrom($this->status());
    }

    public function isHandedOver(): bool
    {
        return $this->order->has_status(OrderStatus::handedOverValues());
    }

    public function statusLabel(): string
    {
        return wc_get_order_status_name($this->status());
    }

    public function isPaid(): bool
    {
        return $this->order->get_date_paid() instanceof \WC_DateTime;
    }

    public function total(): float
    {
        return (float) $this->order->get_total();
    }

    public function formattedTotal(): string
    {
        return (string) $this->order->get_formatted_order_total();
    }

    public function customerName(): string
    {
        return (string) $this->order->get_formatted_billing_full_name();
    }

    public function billingPhone(): string
    {
        return trim((string) $this->order->get_billing_phone());
    }

    public function paymentStatusLabel(): string
    {
        return match (true) {
            $this->order->has_status(WcOrderStatus::REFUNDED) => __('Terugbetaald', 'minomarkt'),
            (float) $this->order->get_total_refunded() > 0 => __('Gedeeltelijk terugbetaald', 'minomarkt'),
            $this->order->has_status(WcOrderStatus::FAILED) => __('Betaling mislukt', 'minomarkt'),
            $this->order->has_status(WcOrderStatus::CANCELLED) => __('Geannuleerd', 'minomarkt'),
            $this->isPaid() => __('Betaald', 'minomarkt'),
            default => __('Niet betaald', 'minomarkt'),
        };
    }

    public function paymentMethodTitle(): string
    {
        return (string) $this->order->get_payment_method_title();
    }

    public function origin(): OrderOrigin
    {
        return OrderOrigin::fromOrder($this->order);
    }

    public function slotStart(): ?\DateTimeImmutable
    {
        return $this->parseSlot(OrderMeta::PICKUP_SLOT_START);
    }

    public function slotEnd(): ?\DateTimeImmutable
    {
        return $this->parseSlot(OrderMeta::PICKUP_SLOT_END);
    }

    public function setSlot(\DateTimeImmutable $start, \DateTimeImmutable $end): void
    {
        $this->order->update_meta_data(OrderMeta::PICKUP_SLOT_START->value, $start->format('Y-m-d H:i:s'));
        $this->order->update_meta_data(OrderMeta::PICKUP_SLOT_END->value, $end->format('Y-m-d H:i:s'));
        $this->order->save();
    }

    public function slotLabel(): string
    {
        $start = $this->slotStart();
        $end = $this->slotEnd();
        if ($start === null || $end === null) {
            return '';
        }

        return wp_date('l j F · H:i', $start->getTimestamp()) . '–' . wp_date('H:i', $end->getTimestamp());
    }

    public function slotShortLabel(): string
    {
        $start = $this->slotStart();
        $end = $this->slotEnd();
        if ($start === null || $end === null) {
            return '';
        }

        return wp_date('H:i', $start->getTimestamp()) . '–' . wp_date('H:i', $end->getTimestamp());
    }

    public function customerNote(): string
    {
        return trim((string) $this->order->get_meta(OrderMeta::PICKUP_NOTES->value));
    }

    public function hasCustomerNote(): bool
    {
        return $this->customerNote() !== '';
    }

    public function hasStaffNote(): bool
    {
        return $this->order->get_meta(OrderMeta::HAS_STAFF_NOTE->value) === '1'
            || $this->order->get_meta(OrderMeta::LEGACY_HAS_STAFF_NOTE->value) === '1';
    }

    public function markStaffNote(): void
    {
        $this->order->update_meta_data(OrderMeta::HAS_STAFF_NOTE->value, '1');
        $this->order->save();
    }

    public function collectorName(): string
    {
        return trim((string) $this->order->get_meta(OrderMeta::COLLECTOR_NAME->value));
    }

    public function collectorPhone(): string
    {
        return trim((string) $this->order->get_meta(OrderMeta::COLLECTOR_PHONE->value));
    }

    public function effectivePhone(): string
    {
        $phone = $this->collectorPhone();
        if ($phone !== '') {
            return $phone;
        }

        return $this->billingPhone();
    }

    public function effectiveCollectorName(): string
    {
        $name = $this->collectorName();
        if ($name !== '') {
            return $name;
        }

        return (string) $this->order->get_billing_first_name();
    }

    public function isReadyDispatched(): bool
    {
        return $this->order->get_meta(OrderMeta::READY_DISPATCHED->value) === '1';
    }

    public function markReadyDispatched(): void
    {
        $this->order->update_meta_data(OrderMeta::READY_DISPATCHED->value, '1');
        $this->order->save();
    }

    public function isBulkClosed(): bool
    {
        return $this->order->get_meta(OrderMeta::BULK_CLOSED->value) === '1';
    }

    public function isOverdueReady(?\DateTimeImmutable $now = null): bool
    {
        if ($this->status() !== OrderStatus::READY_PICKUP->value) {
            return false;
        }

        $end = $this->slotEnd();
        if ($end === null) {
            return false;
        }

        $now ??= new \DateTimeImmutable('now', wp_timezone());

        return $end < $now;
    }

    public function isAccountLinkPending(): bool
    {
        return $this->order->get_meta(OrderMeta::ACCOUNT_LINK_PENDING->value) === '1';
    }

    public function markAccountLinkPending(): void
    {
        $this->order->update_meta_data(OrderMeta::ACCOUNT_LINK_PENDING->value, '1');
        $this->order->save();
    }

    public function clearAccountLinkPending(): void
    {
        $this->order->delete_meta_data(OrderMeta::ACCOUNT_LINK_PENDING->value);
        $this->order->save();
    }

    public function hasAccountOptIn(): bool
    {
        return $this->order->get_meta(OrderMeta::ACCOUNT_OPT_IN->value) === '1';
    }

    public function clearAccountOptIn(): void
    {
        $this->order->delete_meta_data(OrderMeta::ACCOUNT_OPT_IN->value);
        $this->order->save();
    }

    /**
     * @return list<MarketingChannel>
     */
    public function marketingObjections(): array
    {
        $raw = $this->order->get_meta(OrderMeta::MARKETING_OBJECTIONS->value);
        $values = is_array($raw) ? $raw : explode(',', (string) $raw);

        $objections = [];
        foreach ($values as $value) {
            $channel = is_string($value) ? MarketingChannel::tryFrom(trim($value)) : null;
            if ($channel !== null && !in_array($channel, $objections, true)) {
                $objections[] = $channel;
            }
        }

        return $objections;
    }

    /**
     * @return list<MessageRef>
     */
    public function trackedMessages(): array
    {
        $decoded = $this->decodedMeta(OrderMeta::CHAT_MESSAGES) ?? [];

        return array_values(array_filter(array_map(MessageRef::fromStored(...), $decoded)));
    }

    public function trackMessage(MessageRef $ref): void
    {
        $tracked = array_values(array_filter(
            $this->trackedMessages(),
            static fn (MessageRef $existing): bool => !$existing->sameSlot($ref),
        ));
        $tracked[] = $ref;

        $encoded = wp_json_encode($tracked);
        if ($encoded === false) {
            return;
        }
        $this->order->update_meta_data(OrderMeta::CHAT_MESSAGES->value, $encoded);
        $this->order->save();
    }

    public function deferChatResync(\DateTimeImmutable $notBefore): void
    {
        $current = (int) $this->order->get_meta(OrderMeta::CHAT_RESYNC_AT->value);
        if ($current >= $notBefore->getTimestamp()) {
            return;
        }

        $this->order->update_meta_data(OrderMeta::CHAT_RESYNC_AT->value, (string) $notBefore->getTimestamp());
        $this->order->save();
    }

    public function clearChatResync(): void
    {
        if ($this->order->get_meta(OrderMeta::CHAT_RESYNC_AT->value) === '') {
            return;
        }

        $this->order->delete_meta_data(OrderMeta::CHAT_RESYNC_AT->value);
        $this->order->save();
    }

    /**
     * @return array<int|string, mixed>|null
     */
    private function decodedMeta(OrderMeta $key): ?array
    {
        $raw = (string) $this->order->get_meta($key->value);
        if ($raw === '') {
            return null;
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : null;
    }

    private function parseSlot(OrderMeta $metaKey): ?\DateTimeImmutable
    {
        $raw = (string) $this->order->get_meta($metaKey->value);
        if ($raw === '') {
            return null;
        }

        $parsed = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $raw, wp_timezone());

        return $parsed === false ? null : $parsed;
    }
}
