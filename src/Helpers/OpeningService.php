<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Order\PickupClosure;
use App\Schema\DayOfWeek;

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
     * @return array<string, OpeningHoursDay>
     */
    public function exceptions(): array
    {
        if ($this === self::Shop) {
            return [];
        }

        $today = current_datetime()->format(PickupClosure::DATE_FORMAT);
        $exceptions = [];
        foreach (OptionsRepository::instance()->pickup()->exceptions() as $row) {
            $date = \DateTimeImmutable::createFromFormat('!' . PickupClosure::DATE_FORMAT, (string) ($row['date'] ?? ''), wp_timezone());
            if ($date === false || $date->format(PickupClosure::DATE_FORMAT) < $today) {
                continue;
            }

            $exceptions[$date->format(PickupClosure::DATE_FORMAT)] = new OpeningHoursDay(
                DayOfWeek::fromIsoNumber((int) $date->format('N')),
                (string) ($row['custom_open'] ?? ''),
                (string) ($row['custom_close'] ?? ''),
                !empty($row['closed']),
            );
        }

        return $exceptions;
    }
}
