<?php

declare(strict_types=1);

namespace App\ThirdParty\Redirection;

final class RedirectionRules
{
    private const string PLAIN_MATCH = 'url';

    public static function releaseAddress(string $url): void
    {
        $path = (string) wp_parse_url($url, PHP_URL_PATH);
        if ($path === '' || $path === '/' || !class_exists(\Red_Item::class) || !class_exists(\Red_Module::class)) {
            return;
        }

        foreach (\Red_Item::get_for_url($path) as $rule) {
            if (!$rule->is_regex() && $rule->get_match_type() === self::PLAIN_MATCH && !str_contains($rule->get_url(), '?')) {
                $rule->disable();
                \Red_Module::flush($rule->get_group_id());
            }
        }
    }
}
