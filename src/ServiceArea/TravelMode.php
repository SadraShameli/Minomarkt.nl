<?php

declare(strict_types=1);

namespace App\ServiceArea;

enum TravelMode: string
{
    case Car = 'car';
    case Bike = 'bike';

    private const float ROUTE_FACTOR = 1.3;

    private const int MINIMUM_MINUTES = 2;

    public function minutes(float $straightLineKm): int
    {
        $routeKm = $straightLineKm * self::ROUTE_FACTOR;

        return max(self::MINIMUM_MINUTES, (int) ceil($routeKm / $this->averageSpeedKmh() * 60));
    }

    public function label(): string
    {
        return match ($this) {
            self::Car => __('Met de auto', 'minomarkt'),
            self::Bike => __('Op de fiets', 'minomarkt'),
        };
    }

    public function phrase(): string
    {
        return match ($this) {
            self::Car => __('met de auto', 'minomarkt'),
            self::Bike => __('op de fiets', 'minomarkt'),
        };
    }

    private function averageSpeedKmh(): float
    {
        return match ($this) {
            self::Car => 40.0,
            self::Bike => 17.0,
        };
    }
}
