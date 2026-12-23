<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Config\OptionsRepository;
use App\Helpers\OpeningHours;
use App\Helpers\OpeningHoursDay;
use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatus;
use App\Order\PickupClosureRepository;
use App\Schema\DayOfWeek;
use App\ThirdParty\Checkout\CheckoutResumption;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;
use App\ThirdParty\Sentry\SentryOperation;
use App\ThirdParty\Sentry\SentryTrace;

final class SlotEngine
{
    public const DAYS_AHEAD = 7;

    /** @var array<string, list<Order>> */
    private array $capacityCache = [];

    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
        private readonly ?\DateTimeImmutable $now = null,
    ) {
    }

    /**
     * @return list<string>
     */
    private static function activeStatuses(): array
    {
        return [WcOrderStatus::ON_HOLD, WcOrderStatus::PROCESSING, WcOrderStatus::COMPLETED, ...OrderStatus::activeValues()];
    }

    /**
     * @return list<string>
     */
    private static function unpaidStatuses(): array
    {
        return [WcOrderStatus::PENDING, WcOrderStatus::FAILED];
    }

    /**
     * @return array<string, string>
     */
    public function getTemplateSlotTimes(): array
    {
        $slotMinutes = $this->options->pickup()->slotDurationMinutes();
        $hours = $this->indexOpeningHours(OpeningHours::pickupDays());

        $earliestMinutes = null;
        $latestMinutes = null;

        foreach ($hours as $h) {
            if (!empty($h['closed']) || empty($h['open']) || empty($h['close'])) {
                continue;
            }
            [$openH, $openM] = $this->parseClock($h['open']);
            [$closeH, $closeM] = $this->parseClock($h['close']);
            $open = $openH * 60 + $openM;
            $close = $closeH * 60 + $closeM;
            if ($earliestMinutes === null || $open < $earliestMinutes) {
                $earliestMinutes = $open;
            }
            if ($latestMinutes === null || $close > $latestMinutes) {
                $latestMinutes = $close;
            }
        }

        if ($earliestMinutes === null || $latestMinutes === null) {
            return [];
        }

        $times = [];
        $cursor = $earliestMinutes;
        while ($cursor + $slotMinutes <= $latestMinutes) {
            $endMinutes = $cursor + $slotMinutes;
            $key = sprintf('%02d:%02d', intdiv($cursor, 60), $cursor % 60);
            $endLabel = sprintf('%02d:%02d', intdiv($endMinutes, 60), $endMinutes % 60);
            $times[$key] = $key . '–' . $endLabel;
            $cursor += $slotMinutes;
        }

        return $times;
    }

    /**
     * @return array<int, array{
     *     date: string,
     *     dayLabel: string,
     *     slots: array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>
     * }>
     */
    public function getAvailableDays(int $daysAhead = self::DAYS_AHEAD, int $minLeadTimeHours = 0, ?\DateTimeImmutable $onlyDay = null): array
    {
        return iterator_to_array($this->availableDays($daysAhead, $minLeadTimeHours, $onlyDay), false);
    }

    /**
     * @return array<int, array{
     *     date: string,
     *     dayLabel: string,
     *     slots: array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>
     * }>
     */
    public function getAvailableDaysForCart(): array
    {
        return SentryTrace::measure(SentryOperation::PickupTimes, fn (): array => iterator_to_array($this->availableDaysForCart(), false));
    }

    public function availabilityOf(string $start, string $end, ?\WC_Order $candidate = null): SlotAvailability
    {
        foreach ($this->availableDaysForCart($candidate) as $day) {
            foreach ($day['slots'] as $slot) {
                if ($slot['start'] === $start && $slot['end'] === $end) {
                    return $slot['available'] ? SlotAvailability::Offered : SlotAvailability::Full;
                }
            }
        }

        return SlotAvailability::NotOffered;
    }

    public function nextAvailableSlotStart(): ?\DateTimeImmutable
    {
        foreach ($this->availableDaysForCart() as $day) {
            foreach ($day['slots'] as $slot) {
                if ($slot['available']) {
                    return new \DateTimeImmutable($slot['start'], wp_timezone());
                }
            }
        }

        return null;
    }

    public function pickupWindow(\DateTimeImmutable $day): ?PickupWindow
    {
        $hours = $this->hoursFor(
            $day,
            $this->indexExceptions($this->options->pickup()->exceptions()),
            $this->indexOpeningHours(OpeningHours::pickupDays()),
        );

        return $hours !== null ? new PickupWindow($hours['open'], $hours['close']) : null;
    }

    /** @return list<BookablePickupSlot> */
    public function bookableSlotsFor(\DateTimeImmutable $day, int $orderId = 0): array
    {
        $day = $day->setTimezone(wp_timezone());
        $capacity = $this->options->pickup()->maxOrdersPerSlot();
        $slots = $this->getAvailableDays(1, onlyDay: $day)[0]['slots'] ?? [];

        $result = [];
        foreach ($slots as $slot) {
            $start = new \DateTimeImmutable($slot['start'], $day->getTimezone());
            $end = new \DateTimeImmutable($slot['end'], $day->getTimezone());
            $remaining = $orderId > 0 ? $this->remainingForRange($start, $end, $capacity, $orderId) : $slot['remaining'];
            $result[] = new BookablePickupSlot($start, $end, $remaining, $capacity);
        }

        return $result;
    }

    public function bookableSlotAt(\DateTimeImmutable $start, int $orderId): ?BookablePickupSlot
    {
        foreach ($this->bookableSlotsFor($start, $orderId) as $slot) {
            if ($slot->start == $start) {
                return $slot;
            }
        }

        return null;
    }

    public function delayAvailability(\DateTimeImmutable $start, \DateTimeImmutable $end, int $orderId): SlotAvailability
    {
        $window = $this->pickupWindow($start);
        if ($start <= $this->clock() || $window === null || !$window->contains($start, $end)) {
            return SlotAvailability::NotOffered;
        }

        $remaining = $this->remainingForRange($start, $end, $this->options->pickup()->maxOrdersPerSlot(), $orderId);

        return $remaining > 0 ? SlotAvailability::Offered : SlotAvailability::Full;
    }

    public function recheckCapacity(string $startIso, ?CheckoutResumption $resumption = null): bool
    {
        $this->clearCapacityCache();

        return $this->capacityRemaining($startIso, $this->options->pickup()->maxOrdersPerSlot(), $resumption) > 0;
    }

    public function capacityRemaining(string $startIso, int $capacity, ?CheckoutResumption $resumption = null): int
    {
        $excludedId = $resumption?->heldOrderIdForSlot($startIso, $this->clock(), $this->options->pickup()->unpaidHoldMinutes()) ?? 0;
        $start = new \DateTimeImmutable($startIso, wp_timezone());
        $end = $this->slotEnd($start);

        return $this->remainingForRange($start, $end, $capacity, $excludedId);
    }

    public function canPayAgain(\WC_Order $order): bool
    {
        if (!$order->needs_payment()) {
            return false;
        }
        $wrapped = Order::from($order);
        $start = $wrapped->slotStart();
        if ($start === null) {
            return true;
        }
        $end = $wrapped->slotEnd();
        $earliest = $this->clock()->setTimezone(new \DateTimeZone('UTC'))->modify('+' . $this->options->pickup()->leadTimeMinutes() . ' minutes');
        $window = $this->pickupWindow($start);
        if ($start < $earliest || $end === null || $window === null || !$window->contains($start, $end)) {
            return false;
        }

        return !$this->unpaidHoldExpired($order) || $this->recheckCapacity($start->format('Y-m-d H:i:s'));
    }

    public function unpaidHoldExpired(\WC_Order $order): bool
    {
        if (!$order->has_status(self::unpaidStatuses())) {
            return false;
        }

        return !PickupHold::active($order, $this->clock(), $this->options->pickup()->unpaidHoldMinutes());
    }

    public function clearCapacityCache(): void
    {
        $this->capacityCache = [];
    }

    public function refreshAvailability(): void
    {
        $this->clearCapacityCache();
        PickupClosureRepository::clearCache();
    }

    private function remainingForRange(\DateTimeImmutable $start, \DateTimeImmutable $end, int $capacity, int $excludedId): int
    {
        $events = [];
        $now = $this->clock();
        $holdMinutes = $this->options->pickup()->unpaidHoldMinutes();
        foreach ($this->ordersForCapacity($start) as $order) {
            $wc = $order->wc();
            if ($order->id() === $excludedId || (!$wc->has_status(self::activeStatuses()) && !($wc->has_status(self::unpaidStatuses()) && PickupHold::active($wc, $now, $holdMinutes)))) {
                continue;
            }

            $bookedStart = $order->slotStart();
            if ($bookedStart === null || $bookedStart >= $end) {
                continue;
            }
            $bookedEnd = $order->slotEnd();
            if ($bookedEnd === null || $bookedEnd <= $bookedStart) {
                $bookedEnd = $this->slotEnd($bookedStart);
            }
            if ($bookedEnd <= $start) {
                continue;
            }

            $from = max($start->getTimestamp(), $bookedStart->getTimestamp());
            $until = min($end->getTimestamp(), $bookedEnd->getTimestamp());
            $events[$from] = ($events[$from] ?? 0) + 1;
            $events[$until] = ($events[$until] ?? 0) - 1;
        }

        ksort($events, SORT_NUMERIC);
        $occupied = 0;
        $peak = 0;
        foreach ($events as $change) {
            $occupied += $change;
            $peak = max($peak, $occupied);
        }

        return max(0, $capacity - $peak);
    }

    /** @return list<Order> */
    private function ordersForCapacity(\DateTimeImmutable $start): array
    {
        $day = $start->setTime(0, 0);
        $key = $day->format('Y-m-d');
        if (isset($this->capacityCache[$key])) {
            return $this->capacityCache[$key];
        }

        $orders = [];
        $statuses = array_values(array_unique([...self::activeStatuses(), ...self::unpaidStatuses()]));
        foreach (OrderQuery::forSlotRange($day->modify('-1 day'), $day->modify('+1 day'), $statuses) as $candidate) {
            $order = Order::findFresh((int) $candidate->get_id());
            if ($order !== null) {
                $orders[] = $order;
            }
        }

        return $this->capacityCache[$key] = $orders;
    }

    private function slotEnd(\DateTimeImmutable $start): \DateTimeImmutable
    {
        return $start->modify(sprintf('+%d minutes', $this->options->pickup()->slotDurationMinutes()));
    }

    public function newHoldUntil(): string
    {
        return PickupHold::renewedUntil($this->clock(), $this->options->pickup()->unpaidHoldMinutes());
    }

    private function clock(): \DateTimeImmutable
    {
        return $this->now ?? new \DateTimeImmutable('now', wp_timezone());
    }

    /**
     * @return \Generator<int, array{
     *     date: string,
     *     dayLabel: string,
     *     slots: array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>
     * }>
     */
    private function availableDaysForCart(?\WC_Order $candidate = null): \Generator
    {
        $cart = PreorderCart::current();
        if ($cart->issue() !== null) {
            return;
        }

        yield from $this->availableDays(self::DAYS_AHEAD, 0, $cart->pickupDate(), CheckoutResumption::current($candidate));
    }

    /**
     * @return \Generator<int, array{
     *     date: string,
     *     dayLabel: string,
     *     slots: array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>
     * }>
     */
    private function availableDays(int $daysAhead, int $minLeadTimeHours, ?\DateTimeImmutable $onlyDay, ?CheckoutResumption $resumption = null): \Generator
    {
        $pickup = $this->options->pickup();
        $slotMinutes = $pickup->slotDurationMinutes();
        $capacity = $pickup->maxOrdersPerSlot();
        $leadHours = max($minLeadTimeHours, $pickup->leadTimeMinutes() / 60);
        $advance = $pickup->advanceDaysVisible($daysAhead);
        $exceptions = $this->indexExceptions($pickup->exceptions());
        $openingHours = $this->indexOpeningHours(OpeningHours::pickupDays());

        $tz = wp_timezone();
        $now = $this->clock()->setTimezone($tz);
        $earliest = $now->modify('+' . max(1, (int) ($leadHours * 60)) . ' minutes');

        foreach ($this->candidateDays($now, min($daysAhead, $advance), $onlyDay) as $cursor) {
            $dateKey = $cursor->format('Y-m-d');

            $hours = $this->hoursFor($cursor, $exceptions, $openingHours);
            if ($hours === null) {
                continue;
            }

            $slots = $this->generateSlots(day: $cursor, hours: $hours, slotMinutes: $slotMinutes, earliest: $earliest, capacity: $capacity, resumption: $resumption);
            if ($slots === []) {
                continue;
            }

            $dayLabel = wp_date('l j F', $cursor->getTimestamp());
            yield [
                'date' => $dateKey,
                'dayLabel' => $dayLabel === false ? '' : $dayLabel,
                'slots' => $slots,
            ];
        }
    }

    /**
     * @param array<string, array{open: string, close: string, closed: bool}> $exceptions
     * @param array<string, array{open: string, close: string, closed: bool}> $openingHours
     * @return array{open: string, close: string, closed: bool}|null
     */
    private function hoursFor(\DateTimeImmutable $day, array $exceptions, array $openingHours): ?array
    {
        $dayOfWeek = DayOfWeek::fromIsoNumber((int) $day->format('N'))->dutchKey();
        $hours = $exceptions[$day->format('Y-m-d')] ?? $openingHours[$dayOfWeek] ?? null;

        if (!is_array($hours) || $hours['open'] === '' || $hours['close'] === '' || $hours['closed']) {
            return null;
        }

        return $hours;
    }

    /**
     * @return list<\DateTimeImmutable>
     */
    private function candidateDays(\DateTimeImmutable $now, int $count, ?\DateTimeImmutable $onlyDay): array
    {
        if ($onlyDay !== null) {
            $today = $now->setTime(0, 0);
            $day = $today->setDate((int) $onlyDay->format('Y'), (int) $onlyDay->format('n'), (int) $onlyDay->format('j'));

            return $day < $today ? [] : [$day];
        }

        $days = [];
        for ($i = 0; $i < $count; $i++) {
            $days[] = $now->modify("+{$i} days")->setTime(0, 0);
        }

        return $days;
    }

    /**
     * @param array{open: string, close: string, closed?: bool} $hours
     * @return array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>
     */
    private function generateSlots(
        \DateTimeImmutable $day,
        array $hours,
        int $slotMinutes,
        \DateTimeImmutable $earliest,
        int $capacity,
        ?CheckoutResumption $resumption,
    ): array {
        [$openH, $openM] = $this->parseClock($hours['open']);
        [$closeH, $closeM] = $this->parseClock($hours['close']);

        $open = $day->setTime($openH, $openM);
        $dayClose = $day->setTime($closeH, $closeM);

        $slotStart = $open;
        if ($earliest > $slotStart) {
            $elapsed = (int) ceil(
                ($earliest->getTimestamp() - $slotStart->getTimestamp()) / ($slotMinutes * 60)
            );
            $slotStart = $slotStart->modify('+' . ($elapsed * $slotMinutes) . ' minutes');
        }

        $slots = [];
        while ($slotStart < $dayClose) {
            $slotEnd = $slotStart->modify("+{$slotMinutes} minutes");
            if ($slotEnd > $dayClose) {
                break;
            }

            $startIso = $slotStart->format('Y-m-d H:i:s');
            $endIso = $slotEnd->format('Y-m-d H:i:s');
            $remaining = $this->capacityRemaining($startIso, $capacity, $resumption);
            $available = $remaining > 0;

            $slots[] = [
                'start' => $startIso,
                'end' => $endIso,
                'timestamp' => $slotStart->getTimestamp(),
                'label' => $slotStart->format('H:i') . '–' . $slotEnd->format('H:i'),
                'available' => $available,
                'remaining' => $remaining,
            ];

            $slotStart = $slotEnd;
        }

        return $slots;
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function parseClock(string $clock): array
    {
        $parts = explode(':', $clock);
        return [
            (int) $parts[0],
            (int) ($parts[1] ?? 0),
        ];
    }

    /**
     * @param array<string, OpeningHoursDay> $days
     * @return array<string, array{open: string, close: string, closed: bool}>
     */
    private function indexOpeningHours(array $days): array
    {
        $by = [];
        foreach ($days as $key => $day) {
            $by[$key] = [
                'open' => $day->open,
                'close' => $day->close,
                'closed' => $day->closed,
            ];
        }
        return $by;
    }

    /**
     * @param array<int, array{date?: string, closed?: bool, custom_open?: string, custom_close?: string}> $rows
     * @return array<string, array{open: string, close: string, closed: bool}>
     */
    private function indexExceptions(array $rows): array
    {
        $by = [];
        foreach ($rows as $row) {
            $date = (string) ($row['date'] ?? '');
            if ($date === '') {
                continue;
            }
            $by[$date] = [
                'open' => (string) ($row['custom_open'] ?? ''),
                'close' => (string) ($row['custom_close'] ?? ''),
                'closed' => !empty($row['closed']),
            ];
        }
        return $by;
    }
}
