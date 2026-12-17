<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class RunReportRequest extends GooglePayload
{
    private const int ROW_LIMIT = 1000;

    /**
     * @param list<FieldName> $metrics
     * @param list<FieldName> $dimensions
     */
    public function __construct(
        private DateRange $range,
        private array $metrics,
        private array $dimensions = [],
    ) {
    }

    public function jsonSerialize(): array
    {
        return [
            'dateRanges' => [$this->range],
            'metrics' => $this->metrics,
            'dimensions' => $this->dimensions,
            'limit' => self::ROW_LIMIT,
        ];
    }
}
