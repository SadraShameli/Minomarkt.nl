<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

enum AlgoliaIndex: string
{
    case Content = 'content';

    private const string SEPARATOR = '_';

    private const string TEMPORARY_SUFFIX = 'tmp';

    private const string FALLBACK_SITE = 'site';

    public function name(): string
    {
        $host = wp_parse_url(home_url(), PHP_URL_HOST);

        return sanitize_title(is_string($host) && $host !== '' ? $host : self::FALLBACK_SITE) . self::SEPARATOR . $this->value;
    }

    public function temporaryName(): string
    {
        return $this->name() . self::SEPARATOR . self::TEMPORARY_SUFFIX;
    }
}
