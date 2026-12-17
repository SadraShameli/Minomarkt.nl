<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics;

use App\Core\Http\HttpBodyFormat;
use App\ThirdParty\Google\Http\GoogleOperation as GoogleOperationContract;

enum AnalyticsOperation: string implements GoogleOperationContract
{
    case RunReports = 'bezoekerscijfers lezen';

    public function label(): string
    {
        return $this->value;
    }

    public function method(): string
    {
        return 'POST';
    }

    public function url(string $propertyId): string
    {
        return 'https://analyticsdata.googleapis.com/v1beta/properties/' . rawurlencode($propertyId) . ':batchRunReports';
    }

    public function bodyFormat(): HttpBodyFormat
    {
        return HttpBodyFormat::Json;
    }
}
