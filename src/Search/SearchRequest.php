<?php

declare(strict_types=1);

namespace App\Search;

final class SearchRequest
{
    public const string KEYWORD_PARAM = 's';

    public static function isActive(): bool
    {
        return isset($_GET[self::KEYWORD_PARAM]);
    }

    public static function keyword(): string
    {
        $raw = $_GET[self::KEYWORD_PARAM] ?? null;

        return is_string($raw) ? trim(sanitize_text_field(wp_unslash($raw))) : '';
    }

    public static function url(): string
    {
        return add_query_arg(self::KEYWORD_PARAM, rawurlencode(self::keyword()), home_url('/'));
    }
}
