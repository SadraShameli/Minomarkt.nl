<?php

declare(strict_types=1);

namespace App\Helpers;

final class WcNotices
{
    /**
     * @return list<WcNoticeError>
     */
    public static function errors(): array
    {
        return array_values(array_filter(array_map(self::errorOf(...), wc_get_notices('error'))));
    }

    /**
     * @param \Closure(WcNoticeError): string $fieldOf
     * @return array<string, string>
     */
    public static function takeFieldErrors(\Closure $fieldOf): array
    {
        $errors = [];
        $others = [];
        $notices = wc_get_notices();
        foreach (is_array($notices['error'] ?? null) ? $notices['error'] : [] as $notice) {
            $error = self::errorOf($notice);
            $field = $error !== null ? $fieldOf($error) : '';
            if ($error !== null && $field !== '') {
                $errors[$field] ??= html_entity_decode($error->message, ENT_QUOTES | ENT_HTML5, 'UTF-8');
            } else {
                $others[] = $notice;
            }
        }
        wc_set_notices(array_filter([...$notices, 'error' => $others]));

        return $errors;
    }

    public static function firstError(string $fallback): string
    {
        $message = html_entity_decode(self::errors()[0]->message ?? '', ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return $message !== '' ? $message : $fallback;
    }

    public static function hasError(string $message): bool
    {
        return array_any(self::errors(), static fn (WcNoticeError $error): bool => str_contains($error->message, $message));
    }

    private static function errorOf(mixed $notice): ?WcNoticeError
    {
        if (!is_array($notice) || !is_string($notice['notice'] ?? null)) {
            return null;
        }
        $field = is_array($notice['data'] ?? null) ? ($notice['data']['id'] ?? '') : '';

        return new WcNoticeError(wp_strip_all_tags($notice['notice']), is_string($field) ? $field : '');
    }
}
