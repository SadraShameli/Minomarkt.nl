<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class SearchAnalyticsQuery extends GooglePayload
{
    private const int DEFAULT_ROW_LIMIT = 1000;

    public function __construct(
        private string $startDate,
        private string $endDate,
        private ?SearchDimension $dimension = null,
        private int $rowLimit = self::DEFAULT_ROW_LIMIT,
    ) {
    }

    public function jsonSerialize(): array
    {
        return [
            'startDate' => $this->startDate,
            'endDate' => $this->endDate,
            'dimensions' => $this->dimension !== null ? [$this->dimension->value] : [],
            'rowLimit' => $this->rowLimit,
        ];
    }
}
