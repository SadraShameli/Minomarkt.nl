<?php

declare(strict_types=1);

namespace App\Order;

use App\Helpers\TimeRange;

final class OrderStatsCompiler
{
    private const TOP_LIMIT = 3;

    public function forDay(\DateTimeImmutable $day): OrderStats
    {
        return $this->analyze(OrderQuery::forSlotDay($day, OrderQuery::statisticsStatuses()));
    }

    public function forRange(\DateTimeImmutable $from, \DateTimeImmutable $until): OrderStats
    {
        return $this->analyze(OrderQuery::forSlotRange($from, $until, OrderQuery::statisticsStatuses()));
    }

    public function bookedBy(\DateTimeImmutable $cutoff): OrderStats
    {
        return $this->analyze(array_filter(
            OrderQuery::forSlotDay($cutoff, OrderQuery::statisticsStatuses()),
            static function (\WC_Order $order) use ($cutoff): bool {
                $created = $order->get_date_created();

                return $created instanceof \WC_DateTime && $created->getTimestamp() <= $cutoff->getTimestamp();
            },
        ), $cutoff);
    }

    public function allTime(): OrderStats
    {
        return $this->analyze(OrderQuery::reportableHistory());
    }

    /**
     * @param iterable<int, \WC_Order> $orders
     */
    public function analyze(iterable $orders, ?\DateTimeImmutable $now = null): OrderStats
    {
        $now ??= new \DateTimeImmutable('now', wp_timezone());

        $totalCount = 0;
        $revenue = 0.0;
        $active = 0;
        $pickedUp = 0;
        $cancelled = 0;
        $paid = 0.0;
        $refunded = 0.0;
        $unpaid = 0.0;
        $cashPaid = 0.0;
        $cashDue = 0.0;
        $overdueReady = 0;
        $overduePreparation = 0;
        $noShows = 0;
        $notesCount = 0;
        /** @var array<string, int> $statusCounts */
        $statusCounts = [];
        /** @var array<string, int> $productCounts */
        $productCounts = [];
        /** @var array<string, PaymentTotal> $payments */
        $payments = [];
        /** @var array<string, int> $hourBuckets */
        $hourBuckets = [];
        /** @var array<string, int> $sources */
        $sources = [];
        /** @var array<string, DayTotal> $days */
        $days = [];
        $firstSlot = null;
        $lastSlot = null;

        foreach ($orders as $wcOrder) {
            $totalCount++;
            $order = Order::from($wcOrder);
            $status = $order->status();
            $statusCounts[$status] = ($statusCounts[$status] ?? 0) + 1;

            $isCancelled = $status === OrderStatus::CANCELLED->value;
            $isFullyRefunded = $status === OrderQuery::REFUNDED_STATUS;
            $hasOrderValue = !$isCancelled && !$isFullyRefunded;
            $total = $order->total();
            $refund = (float) $wcOrder->get_total_refunded();
            $refunded += $refund;
            $cash = $wcOrder->get_payment_method() === \WC_Gateway_COD::ID;
            if ($order->isPaid()) {
                $paid += $total;
                if ($cash) {
                    $cashPaid += $total - $refund;
                }
            } elseif ($hasOrderValue) {
                $unpaid += $total;
                if ($cash) {
                    $cashDue += $total;
                }
            }
            if ($isCancelled) {
                $cancelled++;
            } elseif ($hasOrderValue) {
                $active++;
                $revenue += $total;
            }

            if ($order->isHandedOver()) {
                $pickedUp++;
            }

            if ($status === OrderStatus::NO_SHOW->value) {
                $noShows++;
            }

            if ($order->isOverdueReady($now)) {
                $overdueReady++;
            }
            $slotEnd = $order->slotEnd();
            if ($slotEnd !== null && $slotEnd < $now && in_array($status, OrderStatus::stillOpenValues(), true)) {
                $overduePreparation++;
            }

            if ($order->hasCustomerNote() || $order->hasStaffNote()) {
                $notesCount++;
            }

            $start = $order->slotStart();
            if ($start !== null) {
                $time = $start->format('H:i');
                $firstSlot = $firstSlot === null || $time < $firstSlot ? $time : $firstSlot;
                $lastSlot = $lastSlot === null || $time > $lastSlot ? $time : $lastSlot;

                if ($hasOrderValue) {
                    $hourKey = TimeRange::join($start->format('H:00'), $start->modify('+1 hour')->format('H:00'));
                    $hourBuckets[$hourKey] = ($hourBuckets[$hourKey] ?? 0) + 1;

                    $dayKey = $start->format('Y-m-d');
                    $days[$dayKey] = ($days[$dayKey] ?? new DayTotal($start->setTime(0, 0), 0, 0.0))->add($order->total());
                }
            }

            if (!$hasOrderValue) {
                continue;
            }

            $source = $order->origin()->source->value;
            $sources[$source] = ($sources[$source] ?? 0) + 1;

            $method = trim($order->paymentMethodTitle());
            if ($method !== '') {
                $payments[$method] = ($payments[$method] ?? new PaymentTotal($method, 0, 0.0))->add($order->total());
            }

            foreach ($wcOrder->get_items() as $item) {
                if (!$item instanceof \WC_Order_Item_Product) {
                    continue;
                }

                $name = trim((string) $item->get_name());
                if ($name !== '') {
                    $productCounts[$name] = ($productCounts[$name] ?? 0) + (int) $item->get_quantity();
                }
            }
        }

        arsort($productCounts);
        arsort($hourBuckets);
        arsort($sources);
        ksort($days);
        uasort($payments, static fn (PaymentTotal $a, PaymentTotal $b): int => $b->total <=> $a->total);

        return new OrderStats(
            totalCount: $totalCount,
            active: $active,
            revenue: $revenue,
            pickedUp: $pickedUp,
            cancelled: $cancelled,
            overdueReady: $overdueReady,
            noShows: $noShows,
            notesCount: $notesCount,
            statusCounts: $statusCounts,
            topProducts: array_slice($productCounts, 0, self::TOP_LIMIT, true),
            payments: array_values($payments),
            peakHours: array_slice($hourBuckets, 0, self::TOP_LIMIT, true),
            firstSlot: $firstSlot,
            lastSlot: $lastSlot,
            sources: $sources,
            days: $days,
            paid: $paid,
            refunded: $refunded,
            unpaid: $unpaid,
            cashPaid: $cashPaid,
            cashDue: $cashDue,
            overduePreparation: $overduePreparation,
        );
    }
}
