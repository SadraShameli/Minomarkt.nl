<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

use App\Core\Http\HttpBodyFormat;
use App\ThirdParty\Google\Http\GoogleOperation as GoogleOperationContract;

enum SearchConsoleOperation: string implements GoogleOperationContract
{
    case QueryAnalytics = 'zoekcijfers lezen';

    public function label(): string
    {
        return $this->value;
    }

    public function method(): string
    {
        return 'POST';
    }

    public function url(string $site): string
    {
        return 'https://www.googleapis.com/webmasters/v3/sites/' . rawurlencode($site) . '/searchAnalytics/query';
    }

    public function bodyFormat(): HttpBodyFormat
    {
        return HttpBodyFormat::Json;
    }
}
