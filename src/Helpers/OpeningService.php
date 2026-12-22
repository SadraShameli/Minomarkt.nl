<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\PickupClosure;
use App\Order\PickupClosureRepository;

enum OpeningService
{
    case Pickup;
    case Shop;

    public function label(): string
    {
        return match ($this) {
            self::Pickup => __('Eten afhalen', 'minomarkt'),
            self::Shop => __('Winkel en pakketservice', 'minomarkt'),
        };
    }

    /**
     * @return array<string, OpeningHoursDay>
     */
    public function days(): array
    {
        return match ($this) {
            self::Pickup => OpeningHours::pickupDays(),
            self::Shop => OpeningHours::shopDays(),
        };
    }

    /**
     * @return list<string>
     */
    public function closedDates(): array
    {
        return $this === self::Shop ? [] : array_values(array_map(
            static fn (PickupClosure $closure): string => $closure->dateKey(),
            (new PickupClosureRepository())->upcoming(),
        ));
    }
}
