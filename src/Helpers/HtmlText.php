<?php

declare(strict_types=1);

namespace App\Helpers;

final class HtmlText
{
    private const string FIXED_SPACE = "\u{00A0}";

    private const string INSIDE_PLACE_NAME = '/(?<=\bDe) (?=\p{Lu})|(?<=\b\d{4}) (?=[A-Z]{2}\b)/u';

    public static function withWholePlaceNames(string $text): string
    {
        return preg_replace(self::INSIDE_PLACE_NAME, self::FIXED_SPACE, $text) ?? $text;
    }

    public static function unbroken(string $text): string
    {
        return str_replace(' ', self::FIXED_SPACE, $text);
    }

    public static function plain(string $value): string
    {
        $separated = preg_replace('~</(?:address|article|aside|blockquote|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|li|main|nav|ol|p|section|table|td|th|tr|ul)\s*>|<(?:br|hr)\b[^>]*>~i', ' ', strip_shortcodes($value)) ?? $value;
        $text = html_entity_decode(wp_strip_all_tags($separated), ENT_QUOTES | ENT_HTML5, get_bloginfo('charset'));

        return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $text) ?? $text);
    }

    public static function withWholeEmailWord(string $value): string
    {
        return preg_replace('/\b(e)-(?=mail)/iu', "$1\u{2011}", $value) ?? $value;
    }

    public static function excerpt(\WP_Post $post, int $words): string
    {
        $written = self::plain($post->post_excerpt);

        return $written !== '' ? $written : wp_trim_words(self::plain($post->post_content), $words, '…');
    }
}
