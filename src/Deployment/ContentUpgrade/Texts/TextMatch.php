<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

enum TextMatch
{
    case Whole;
    case Part;
    case Word;
    case BlockField;

    private const string WORD = '~<[^>]*>(*SKIP)(*FAIL)|(?<![\p{L}\p{N}/-])%s(?![\p{L}\p{N}/-])~u';

    public function replace(string $text, string $old, string $new): string
    {
        return match ($this) {
            self::Whole => $text === $old ? $new : $text,
            self::Part => str_replace($old, $new, $text),
            self::Word => self::withWord($text, $old, $new),
            self::BlockField => str_replace(self::stored($old), self::stored($new), $text),
        };
    }

    private static function withWord(string $text, string $old, string $new): string
    {
        return preg_replace_callback(sprintf(self::WORD, preg_quote($old, '~')), static fn (): string => $new, $text)
            ?? throw new \RuntimeException(sprintf('The word "%s" could not be replaced: %s.', $old, preg_last_error_msg()));
    }

    private static function stored(string $text): string
    {
        return substr(serialize_block_attributes([$text]), 2, -2);
    }
}
