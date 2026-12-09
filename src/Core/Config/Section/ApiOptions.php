<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class ApiOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function birdApiKey(): string
    {
        return (string) ($this->data['bird_api_key'] ?? '');
    }

    public function birdSender(): string
    {
        return (string) ($this->data['bird_sender'] ?? 'MinoMarkt');
    }

    public function smsEnabled(): bool
    {
        return (bool) ($this->data['sms_enabled'] ?? true);
    }

    public function postcodeApiKey(): string
    {
        return (string) ($this->data['postcode_api_key'] ?? '');
    }

    public function postcodeApiSecret(): string
    {
        return (string) ($this->data['postcode_api_secret'] ?? '');
    }

    public function googleMapsPlaceName(): string
    {
        return (string) ($this->data['google_maps_place_name'] ?? '');
    }

    public function googleMapsPlaceId(): string
    {
        return (string) ($this->data['google_maps_place_id'] ?? '');
    }
}
