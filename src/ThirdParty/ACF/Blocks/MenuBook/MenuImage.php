<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

final class MenuImage
{
    /**
     * @return array{url: string, width: int, height: int}|null
     */
    public static function fromField(mixed $value): ?array
    {
        $id = match (true) {
            is_int($value) => $value,
            is_numeric($value) => (int) $value,
            is_array($value) && isset($value['id']) => (int) $value['id'],
            default => 0,
        };

        if ($id <= 0) {
            return null;
        }

        $src = wp_get_attachment_image_src($id, 'full');
        if (!is_array($src) || !isset($src[0])) {
            return null;
        }

        return [
            'url' => (string) $src[0],
            'width' => (int) ($src[1] ?? 0),
            'height' => (int) ($src[2] ?? 0),
        ];
    }
}
