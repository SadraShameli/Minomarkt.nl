<?php

declare(strict_types=1);

namespace App\Core;

final class UnbrokenText implements Bootable
{
    private const string FIXED_SPACE = "\u{00A0}";

    private const string WORD_JOINER = "\u{2060}";

    private const string TEXT = '~<(script|style|textarea|title)\b.*?</\1>(*SKIP)(*FAIL)|<[^>]*>(*SKIP)(*FAIL)|[^<]*?(?:\d|De Mare|Coca-Cola)[^<]*|[^<]+(*SKIP)(*FAIL)~s';

    private const string DAYS = 'maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|ma|di|wo|do|vr|za|zo';

    private const string MONTHS = 'januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december';

    /** @var list<string> */
    private const array SEPARATE_LAYOUTS = ['admin/', 'emails/', 'receipts/'];

    public function boot(): void
    {
        add_filter('timber/output', [$this, 'join'], 10, 3);
    }

    /**
     * @param array<string, mixed> $data
     */
    public function join(string $html, array $data, string $template): string
    {
        foreach (self::SEPARATE_LAYOUTS as $folder) {
            if (str_starts_with($template, $folder)) {
                return $html;
            }
        }

        return preg_replace_callback(self::TEXT, self::joined(...), $html) ?? $html;
    }

    /**
     * @param array<array-key, string> $match
     */
    private static function joined(array $match): string
    {
        return preg_replace([
            '~(?<![\d.,:])\d{1,4}\K (?=\p{L})~u',
            '~\bvoor\K (?=\d{1,2}\b)~u',
            '~\d:\d\d\K (?=(?:tot|en|uur)\b)~u',
            '~\d:\d\d\x{A0}(?:tot|en)\K (?=\d{1,2}:\d\d)~u',
            '~\d\x{A0}min\K (?=lezen\b)~u',
            '~\S\K (?=· )~u',
            '~[a-z]\x{A0}·\K (?=\d{1,2}:\d\d)~u',
            '~\b(?:' . self::DAYS . ')\K (?=\d{1,2}\b)~iu',
            '~\b(?:' . self::MONTHS . ')\K (?=\d{4}\b)~iu',
            '~(?:plein|straat|laan|weg)\K (?=\d)~u',
            '~\b0\d{2}\K (?=\d{3} \d{4}\b)~u',
            '~\b0\d{2}\x{A0}\d{3}\K (?=\d{4}\b)~u',
            '~\bDe\K (?=Mare\b)~u',
            '~\bCoca-\K(?=Cola\b)~u',
        ], [
            ...array_fill(0, 13, self::FIXED_SPACE),
            self::WORD_JOINER,
        ], $match[0]) ?? $match[0];
    }
}
