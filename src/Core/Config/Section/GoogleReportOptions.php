<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class GoogleReportOptions
{
    public const string PROPERTY_ID = 'google_analytics_property_id';

    public const string SEARCH_CONSOLE_SITE = 'google_search_console_site';

    public function __construct(public string $propertyId, public string $searchConsoleSite)
    {
    }

    public function hasProperty(): bool
    {
        return preg_match('/\A[0-9]+\z/D', $this->propertyId) === 1;
    }

    public function hasSearchConsoleSite(): bool
    {
        return $this->searchConsoleSite !== '';
    }
}
