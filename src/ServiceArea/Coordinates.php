<?php

declare(strict_types=1);

namespace App\ServiceArea;

final readonly class Coordinates
{
    private const float EARTH_RADIUS_KM = 6371.0;

    public function __construct(
        public float $latitude,
        public float $longitude,
    ) {
    }

    public static function tryFrom(mixed $latitude, mixed $longitude): ?self
    {
        if (!is_numeric($latitude) || !is_numeric($longitude)) {
            return null;
        }

        $lat = (float) $latitude;
        $lng = (float) $longitude;
        if ($lat < -90.0 || $lat > 90.0 || $lng < -180.0 || $lng > 180.0) {
            return null;
        }

        return new self($lat, $lng);
    }

    public function distanceKm(self $other): float
    {
        $fromLat = deg2rad($this->latitude);
        $toLat = deg2rad($other->latitude);
        $deltaLat = $toLat - $fromLat;
        $deltaLng = deg2rad($other->longitude - $this->longitude);

        $haversine = sin($deltaLat / 2) ** 2 + cos($fromLat) * cos($toLat) * sin($deltaLng / 2) ** 2;

        return 2 * self::EARTH_RADIUS_KM * asin(min(1.0, sqrt($haversine)));
    }

    public function directionTo(self $other): CompassDirection
    {
        $fromLat = deg2rad($this->latitude);
        $toLat = deg2rad($other->latitude);
        $deltaLng = deg2rad($other->longitude - $this->longitude);

        $y = sin($deltaLng) * cos($toLat);
        $x = cos($fromLat) * sin($toLat) - sin($fromLat) * cos($toLat) * cos($deltaLng);

        return CompassDirection::fromBearing(rad2deg(atan2($y, $x)));
    }
}
