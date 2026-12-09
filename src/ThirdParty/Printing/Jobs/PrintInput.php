<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptLayout;

final class PrintInput
{
    public static function text(\WP_REST_Request $request, string $key, int $max = 191): string
    {
        $value = $request->get_param($key);
        if (!is_string($value) || strlen($value) > $max) {
            throw new PrintJobConflict(sprintf(__('Ongeldige invoer: %s', 'minomarkt'), $key));
        }

        return sanitize_text_field($value);
    }

    public static function uuid(\WP_REST_Request $request, string $key): string
    {
        $value = self::text($request, $key, 36);
        if (!wp_is_uuid($value)) {
            throw new PrintJobConflict(__('Ongeldige identificatie.', 'minomarkt'));
        }

        return $value;
    }

    public static function integer(\WP_REST_Request $request, string $key): int
    {
        $raw = $request->get_param($key);
        $value = is_int($raw) || is_string($raw) ? filter_var($raw, FILTER_VALIDATE_INT) : false;
        if (!is_int($value) || $value <= 0) {
            throw new PrintJobConflict(__('Ongeldig nummer.', 'minomarkt'));
        }

        return $value;
    }

    public static function layout(\WP_REST_Request $request): ReceiptLayout
    {
        return ReceiptLayout::tryFrom(self::text($request, 'layout', 16)) ?? throw new PrintJobConflict(__('Ongeldig bonformaat.', 'minomarkt'));
    }
}
