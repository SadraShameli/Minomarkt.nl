<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class GoogleBusinessProfileOptions
{
    public const string ENABLED = 'google_business_profile_enabled';

    public const string ACCOUNT_ID = 'google_business_profile_account_id';

    public const string LOCATION_ID = 'google_business_profile_location_id';

    public function __construct(
        public bool $enabled,
        public string $accountId,
        public string $locationId,
    ) {
    }

    public function hasLocation(): bool
    {
        return preg_match('/\A[0-9]+\z/D', $this->accountId) === 1
            && preg_match('/\A[0-9]+\z/D', $this->locationId) === 1;
    }

    public function locationName(): string
    {
        return 'locations/' . $this->locationId;
    }

    public function menuName(): string
    {
        return 'accounts/' . $this->accountId . '/' . $this->locationName() . '/foodMenus';
    }
}
