<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\ACF\Base\BaseBlock;

final class HeroBlockImage
{
    private const string FOCUSPOINT_ID = 'id';

    public static function firstIn(string $content): int
    {
        $fields = BaseBlock::heroImageFields();

        foreach (parse_blocks($content) as $block) {
            $field = $fields[(string) $block['blockName']] ?? null;
            $data = $block['attrs']['data'] ?? null;
            if ($field === null || !is_array($data)) {
                continue;
            }

            $imageId = self::imageId($data[$field] ?? null);
            if ($imageId > 0) {
                return $imageId;
            }
        }

        return 0;
    }

    private static function imageId(mixed $value): int
    {
        if (is_array($value)) {
            $value = $value[self::FOCUSPOINT_ID] ?? null;
        }

        return is_numeric($value) ? (int) $value : 0;
    }
}
