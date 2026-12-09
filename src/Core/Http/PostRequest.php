<?php

declare(strict_types=1);

namespace App\Core\Http;

final class PostRequest
{
    public static function text(string $key, string $default = ''): string
    {
        if (!isset($_POST[$key])) {
            return $default;
        }

        return sanitize_text_field((string) wp_unslash((string) $_POST[$key]));
    }

    public static function textarea(string $key, string $default = ''): string
    {
        if (!isset($_POST[$key])) {
            return $default;
        }

        return sanitize_textarea_field((string) wp_unslash((string) $_POST[$key]));
    }

    public static function int(string $key, int $default = 0): int
    {
        if (!isset($_POST[$key])) {
            return $default;
        }

        return (int) $_POST[$key];
    }

    public static function absInt(string $key, int $default = 0): int
    {
        if (!isset($_POST[$key])) {
            return $default;
        }

        return absint($_POST[$key]);
    }

    public static function bool(string $key): bool
    {
        return !empty($_POST[$key]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function arr(string $key): array
    {
        if (!isset($_POST[$key]) || !is_array($_POST[$key])) {
            return [];
        }

        return $_POST[$key];
    }
}
