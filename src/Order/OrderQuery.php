<?php

declare(strict_types=1);

namespace App\Order;

use App\Core\Content\PostType;
use App\ThirdParty\Notifications\Sms\PhoneNumber;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;
use Automattic\WooCommerce\Utilities\OrderUtil;

final class OrderQuery
{
    public const REFUNDED_STATUS = 'refunded';

    private const RECENT_LIMIT = 24;

    private const HISTORY_PAGE_SIZE = 100;

    /**
     * @return list<\WC_Order>
     */
    public static function activeForCustomer(int $customerId): array
    {
        $orders = wc_get_orders([
            'customer_id' => $customerId,
            'status' => OrderStatus::activeValues(),
            'limit' => -1,
            'orderby' => 'date',
            'order' => 'DESC',
        ]);

        return is_array($orders) ? array_values(array_filter($orders, static fn (mixed $order): bool => $order instanceof \WC_Order)) : [];
    }

    /**
     * @param list<int> $orderIds
     * @return list<int>
     */
    public static function openAmong(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        $open = wc_get_orders([
            'type' => PostType::Order->value,
            'status' => OrderStatus::activeValues(),
            'post__in' => $orderIds,
            'limit' => -1,
            'return' => 'ids',
        ]);

        return is_array($open) ? array_values(array_filter($open, is_int(...))) : [];
    }

    /**
     * @return list<\WC_Order>
     */
    public static function recent(int $limit = self::RECENT_LIMIT): array
    {
        $orders = wc_get_orders([
            'type' => PostType::Order->value,
            'status' => OrderStatus::reportableValues(),
            'limit' => $limit,
            'orderby' => 'date',
            'order' => 'DESC',
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /**
     * @return \Generator<int, \WC_Order>
     */
    public static function reportableHistory(): \Generator
    {
        $page = 1;
        do {
            $orders = wc_get_orders([
                'type' => PostType::Order->value,
                'status' => self::statisticsStatuses(),
                'limit' => self::HISTORY_PAGE_SIZE,
                'page' => $page,
                'orderby' => 'ID',
                'order' => 'ASC',
            ]);
            if (!is_array($orders)) {
                throw new \UnexpectedValueException('WooCommerce did not return an order batch.');
            }

            foreach ($orders as $order) {
                yield $order;
            }
            $page++;
        } while (count($orders) === self::HISTORY_PAGE_SIZE);
    }

    /** @return list<string> */
    public static function statisticsStatuses(): array
    {
        return [...OrderStatus::reportableValues(), self::REFUNDED_STATUS];
    }

    /**
     * @param list<string>|null $statuses
     * @return array<int, \WC_Order>
     */
    public static function forSlotDay(
        \DateTimeImmutable $day,
        ?array $statuses = null,
        int $limit = -1,
    ): array {
        $start = $day->setTime(0, 0, 0);
        $end = $start->modify('+1 day');

        return self::forSlotRange($start, $end, $statuses, $limit);
    }

    /**
     * @param list<string>|null $statuses
     * @return array<int, \WC_Order>
     */
    public static function forSlotRange(
        \DateTimeImmutable $from,
        \DateTimeImmutable $until,
        ?array $statuses = null,
        int $limit = -1,
    ): array {
        $orders = wc_get_orders([
            'status' => $statuses ?? OrderStatus::reportableValues(),
            'limit' => $limit,
            'meta_query' => self::pickupStartRange($from, $until),
            'orderby' => 'meta_value',
            'meta_key' => OrderMeta::PICKUP_SLOT_START->value,
            'order' => 'ASC',
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /**
     * @param list<string> $statuses
     * @return list<Order>
     */
    public static function freshForSlotRange(\DateTimeImmutable $from, \DateTimeImmutable $until, array $statuses): array
    {
        $orderIds = wc_get_orders([
            'status' => $statuses,
            'limit' => -1,
            'meta_query' => self::pickupStartRange($from, $until),
            'return' => 'ids',
        ]);

        return Order::findManyFresh(is_array($orderIds) ? array_values(array_map(intval(...), $orderIds)) : []);
    }

    /**
     * @return list<\WC_Order>
     */
    public static function activeOpen(int $limit = -1): array
    {
        $orders = wc_get_orders([
            'status' => OrderStatus::activeValues(),
            'limit' => $limit,
            'orderby' => 'meta_value',
            'meta_key' => OrderMeta::PICKUP_SLOT_START->value,
            'order' => 'ASC',
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /**
     * @return array<int, \WC_Order>
     */
    public static function readyForCollectionToday(\DateTimeImmutable $today): array
    {
        $start = $today->setTime(0, 0, 0);
        $end = $start->modify('+1 day');

        $orders = wc_get_orders([
            'status' => [OrderStatus::READY_PICKUP->value],
            'limit' => -1,
            'meta_query' => self::pickupStartRange($start, $end),
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /** @return list<array{key: string, value: string, compare: string, type: string}> */
    private static function pickupStartRange(\DateTimeImmutable $from, \DateTimeImmutable $until): array
    {
        return [
            [
                'key' => OrderMeta::PICKUP_SLOT_START->value,
                'value' => $from->format('Y-m-d H:i:s'),
                'compare' => '>=',
                'type' => 'DATETIME',
            ],
            [
                'key' => OrderMeta::PICKUP_SLOT_START->value,
                'value' => $until->format('Y-m-d H:i:s'),
                'compare' => '<',
                'type' => 'DATETIME',
            ],
        ];
    }

    /**
     * @return array<int, \WC_Order>
     */
    public static function awaitingReviewRequest(\DateTimeImmutable $from, \DateTimeImmutable $until): array
    {
        $orders = wc_get_orders([
            'status' => OrderStatus::handedOverValues(),
            'limit' => -1,
            'meta_query' => [
                'relation' => 'AND',
                [
                    'key' => OrderMeta::PICKUP_SLOT_END->value,
                    'value' => [$from->format('Y-m-d H:i:s'), $until->format('Y-m-d H:i:s')],
                    'compare' => 'BETWEEN',
                    'type' => 'DATETIME',
                ],
                [
                    'key' => OrderMeta::REVIEW_REQUEST_OUTCOME->value,
                    'compare' => 'NOT EXISTS',
                ],
            ],
            'orderby' => 'meta_value',
            'meta_key' => OrderMeta::PICKUP_SLOT_END->value,
            'order' => 'ASC',
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /**
     * @param list<string> $statuses
     * @return list<\WC_Order>
     */
    public static function pendingReminderWindow(\DateTimeImmutable $from, \DateTimeImmutable $until, OrderMeta $sentMarker, array $statuses, OrderMeta $slotField = OrderMeta::PICKUP_SLOT_START): array
    {
        $orders = wc_get_orders([
            'status' => $statuses,
            'limit' => -1,
            'meta_query' => [
                'relation' => 'AND',
                [
                    'key' => $slotField->value,
                    'value' => [$from->format('Y-m-d H:i:s'), $until->format('Y-m-d H:i:s')],
                    'compare' => 'BETWEEN',
                    'type' => 'DATETIME',
                ],
                [
                    'key' => $sentMarker->value,
                    'compare' => 'NOT EXISTS',
                ],
            ],
            'orderby' => 'meta_value',
            'meta_key' => $slotField->value,
            'order' => 'ASC',
        ]);

        $pending = [];
        foreach (is_array($orders) ? $orders : [] as $order) {
            if ($order instanceof \WC_Order) {
                $pending[] = $order;
            }
        }

        return $pending;
    }

    public static function reviewRequestsSentBetween(\DateTimeImmutable $from, \DateTimeImmutable $until): int
    {
        $orderIds = wc_get_orders([
            'limit' => -1,
            'return' => 'ids',
            'meta_query' => [
                [
                    'key' => OrderMeta::REVIEW_REQUEST_AT->value,
                    'value' => [$from->format('Y-m-d H:i:s'), $until->format('Y-m-d H:i:s')],
                    'compare' => 'BETWEEN',
                    'type' => 'DATETIME',
                ],
            ],
        ]);

        return is_array($orderIds) ? count($orderIds) : 0;
    }

    /**
     * @return list<string>
     */
    public static function paidStatuses(): array
    {
        return array_values(array_unique([...OrderStatus::paidValues(), ...wc_get_is_paid_statuses()]));
    }

    /**
     * @return list<string>
     */
    public static function unpaidStatuses(): array
    {
        return [WcOrderStatus::PENDING, WcOrderStatus::ON_HOLD];
    }

    /**
     * @param list<string> $statuses
     * @return list<int>
     */
    public static function idsWithPhone(PhoneNumber $phone, array $statuses, int $limit = -1, ?int $customerId = null): array
    {
        $hpos = OrderUtil::custom_orders_table_usage_is_enabled();
        $orderIds = wc_get_orders([
            ...($customerId !== null ? ['customer_id' => $customerId] : []),
            'status' => $statuses,
            'limit' => $limit,
            'return' => 'ids',
            $hpos ? 'field_query' : 'meta_query' => [
                [
                    $hpos ? 'field' : 'key' => $hpos ? 'billing_phone' : '_billing_phone',
                    'value' => $phone->matchingPattern(),
                    'compare' => 'REGEXP',
                ],
            ],
        ]);

        return is_array($orderIds) ? array_values(array_map(static fn (mixed $id): int => is_numeric($id) ? (int) $id : 0, $orderIds)) : [];
    }

    /**
     * @return list<int>
     */
    public static function guestIdsWithPhone(PhoneNumber $phone): array
    {
        return self::idsWithPhone($phone, array_keys(wc_get_order_statuses()), customerId: 0);
    }

    /**
     * @return list<int>
     */
    public static function idsOfCustomer(string $email, int $customerId): array
    {
        $orderIds = wc_get_orders([
            'customer' => array_values(array_filter([$email, $customerId], static fn (string|int $key): bool => $key !== '' && $key !== 0)),
            'limit' => -1,
            'return' => 'ids',
        ]);

        return is_array($orderIds) ? array_values(array_map(intval(...), $orderIds)) : [];
    }

    /**
     * @param list<string> $statuses
     * @return list<int>
     */
    public static function idsOfPerson(string $email, int $customerId, ?PhoneNumber $phone, array $statuses): array
    {
        $lookups = array_filter([
            $email !== '' ? ['billing_email' => $email] : null,
            $customerId > 0 ? ['customer_id' => $customerId] : null,
        ]);

        $found = $phone !== null ? self::idsWithPhone($phone, $statuses) : [];
        foreach ($lookups as $lookup) {
            $orderIds = wc_get_orders($lookup + ['status' => $statuses, 'limit' => -1, 'return' => 'ids']);
            $found = [...$found, ...(is_array($orderIds) ? array_map(intval(...), $orderIds) : [])];
        }

        return array_values(array_unique($found));
    }

    public static function reviewRequestSentSince(string $email, \DateTimeImmutable $since): bool
    {
        $orderIds = wc_get_orders([
            'billing_email' => $email,
            'limit' => 1,
            'return' => 'ids',
            'meta_query' => [
                [
                    'key' => OrderMeta::REVIEW_REQUEST_AT->value,
                    'value' => $since->format('Y-m-d H:i:s'),
                    'compare' => '>=',
                    'type' => 'DATETIME',
                ],
            ],
        ]);

        return is_array($orderIds) && $orderIds !== [];
    }

    /**
     * @return list<int>
     */
    public static function chatResyncDue(\DateTimeImmutable $now, int $limit): array
    {
        $orders = wc_get_orders([
            'limit' => $limit,
            'meta_query' => [
                [
                    'key' => OrderMeta::CHAT_RESYNC_AT->value,
                    'value' => $now->getTimestamp(),
                    'compare' => '<=',
                    'type' => 'NUMERIC',
                ],
            ],
        ]);

        return is_array($orders) ? array_values(array_map(static fn (\WC_Order $order): int => (int) $order->get_id(), $orders)) : [];
    }
}
