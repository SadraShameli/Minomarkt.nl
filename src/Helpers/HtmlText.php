<?php

declare(strict_types=1);

namespace App\Helpers;

final class HtmlText
{
    public static function paragraph(string $text): string
    {
        return '<p>' . esc_html($text) . '</p>';
    }

    public static function plain(string $value): string
    {
        $separated = preg_replace('~</(?:address|article|aside|blockquote|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|li|main|nav|ol|p|section|table|td|th|tr|ul)\s*>|<(?:br|hr)\b[^>]*>~i', ' ', strip_shortcodes($value)) ?? $value;
        $text = html_entity_decode(wp_strip_all_tags($separated), ENT_QUOTES | ENT_HTML5, get_bloginfo('charset'));

        return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $text) ?? $text);
    }

    public static function excerpt(\WP_Post $post, int $words): string
    {
        $source = $post->post_excerpt !== '' ? $post->post_excerpt : $post->post_content;

        return wp_trim_words(self::plain($source), $words, '…');
    }
}
