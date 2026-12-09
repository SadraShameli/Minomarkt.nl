<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\Order\PickupClosureRepository;

final readonly class PickupOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function slotDurationMinutes(): int
    {
        return max(1, (int) ($this->data['slot_duration_minutes'] ?? 30));
    }

    public function maxOrdersPerSlot(): int
    {
        return max(1, (int) ($this->data['max_orders_per_slot'] ?? 5));
    }

    public function leadTimeMinutes(): int
    {
        return max(0, (int) ($this->data['lead_time_minutes'] ?? 60));
    }

    public function unpaidHoldMinutes(): int
    {
        $minutes = $this->data['unpaid_hold_minutes'] ?? null;

        return is_numeric($minutes) ? max(5, min(1440, (int) $minutes)) : 30;
    }

    public function advanceDaysVisible(int $default = 7): int
    {
        return max(1, min(30, (int) ($this->data['advance_days_visible'] ?? $default)));
    }

    public function maxTotalItems(): int
    {
        return max(1, (int) ($this->data['max_total_items'] ?? 100));
    }

    public function maxTotalWeightKg(): int
    {
        return max(1, (int) ($this->data['max_total_weight_kg'] ?? 50));
    }

    public function maxItemsPerProduct(): int
    {
        return max(1, (int) ($this->data['max_items_per_product'] ?? 20));
    }

    public function showSavedAddresses(): bool
    {
        return (bool) ($this->data['show_saved_addresses'] ?? false);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function exceptions(): array
    {
        $rows = $this->configuredExceptions();

        foreach ((new PickupClosureRepository())->upcoming() as $closure) {
            $rows[] = [
                'date' => $closure->dateKey(),
                'closed' => true,
                'custom_open' => '',
                'custom_close' => '',
            ];
        }

        return $rows;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function configuredExceptions(): array
    {
        $raw = $this->data['exceptions'] ?? [];

        return is_array($raw) ? array_values(array_filter($raw, 'is_array')) : [];
    }
}
