<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;
use App\ThirdParty\Google\BusinessProfile\MenuValidationFailed;

final readonly class Money extends GooglePayload
{
    private const int NANO_DECIMALS = 9;

    public string $units;

    public int $nanos;

    public function __construct(public string $currencyCode, string $amount)
    {
        if (preg_match('/\A[A-Z]{3}\z/D', $currencyCode) !== 1 || preg_match('/\A[0-9]{1,9}(?:\.[0-9]{1,9})?\z/D', $amount) !== 1) {
            throw new MenuValidationFailed('een productprijs of valuta is ongeldig.');
        }

        $parts = explode('.', $amount);
        $this->units = (string) (int) $parts[0];
        $this->nanos = (int) str_pad($parts[1] ?? '', self::NANO_DECIMALS, '0');
    }

    /**
     * @return array{currencyCode: string, units: string, nanos: int}
     */
    public function jsonSerialize(): array
    {
        return [
            'currencyCode' => $this->currencyCode,
            'units' => $this->units,
            'nanos' => $this->nanos,
        ];
    }
}
