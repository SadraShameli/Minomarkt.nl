<?php

declare(strict_types=1);

namespace App\Helpers;

final class WcNotices
{
    public static function render(): string
    {
        if (!function_exists('woocommerce_output_all_notices')) {
            return '';
        }

        ob_start();
        woocommerce_output_all_notices();

        return (string) ob_get_clean();
    }

    public static function withoutEmptyWrapper(string $html): string
    {
        return trim(wp_strip_all_tags($html)) === '' ? '' : $html;
    }

    /**
     * @return list<WcNoticeError>
     */
    public static function errors(): array
    {
        $errors = [];
        foreach (wc_get_notices('error') as $notice) {
            if (!is_array($notice) || !is_string($notice['notice'] ?? null)) {
                continue;
            }
            $field = is_array($notice['data'] ?? null) ? ($notice['data']['id'] ?? '') : '';
            $errors[] = new WcNoticeError(wp_strip_all_tags($notice['notice']), is_string($field) ? $field : '');
        }

        return $errors;
    }

    public static function hasError(string $message): bool
    {
        return array_any(self::errors(), static fn (WcNoticeError $error): bool => str_contains($error->message, $message));
    }
}
