<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class Ga4Credentials
{
    private const string MEASUREMENT_ID_CONSTANT = 'MINO_GA4_MEASUREMENT_ID';

    private const string API_SECRET_CONSTANT = 'MINO_GA4_API_SECRET';

    private const string DEFAULT_MEASUREMENT_ID = 'G-Z3T23155JR';

    private const string ENDPOINT = 'https://www.google-analytics.com/mp/collect';

    public function __construct(
        public string $measurementId,
        #[\SensitiveParameter]
        private string $apiSecret,
    ) {
    }

    public static function fromConstants(): ?self
    {
        $secret = defined(self::API_SECRET_CONSTANT) ? constant(self::API_SECRET_CONSTANT) : '';
        if (!is_string($secret) || $secret === '' || !Measuring::isOn()) {
            return null;
        }

        return new self(self::measurementId(), $secret);
    }

    public static function measurementId(): string
    {
        $measurementId = defined(self::MEASUREMENT_ID_CONSTANT) ? constant(self::MEASUREMENT_ID_CONSTANT) : '';

        return is_string($measurementId) && $measurementId !== '' ? $measurementId : self::DEFAULT_MEASUREMENT_ID;
    }

    public function collectUrl(): string
    {
        return self::ENDPOINT . '?' . http_build_query([
            'measurement_id' => $this->measurementId,
            'api_secret' => $this->apiSecret,
        ]);
    }
}
