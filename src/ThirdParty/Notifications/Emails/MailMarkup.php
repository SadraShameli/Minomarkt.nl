<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final class MailMarkup
{
    private const array INLINE_TAGS = [
        'a' => ['href' => true, 'target' => true, 'rel' => true, 'title' => true],
        'br' => [],
        'del' => ['aria-hidden' => true],
        'ins' => [],
        'small' => [],
        'strong' => [],
    ];

    private const array STYLED_TAGS = [
        '<ins>' => '<ins style="text-decoration:none;">',
        ' <small>' => '<br><small style="font-size:15px;font-weight:400;letter-spacing:0;">',
        '<small>' => '<small style="font-size:15px;font-weight:400;letter-spacing:0;">',
    ];

    private const string EDGE_BREAKS = '/^(?:\s|<br\s*\/?>)+|(?:\s|<br\s*\/?>)+$/i';

    public static function inline(string $html): string
    {
        return trim(strtr(wp_kses($html, self::INLINE_TAGS), self::STYLED_TAGS));
    }

    public static function withoutEdgeBreaks(string $html): string
    {
        return strtr((string) preg_replace(self::EDGE_BREAKS, '', $html), self::STYLED_TAGS);
    }

    public static function capture(callable $output): string
    {
        ob_start();
        $output();

        return (string) ob_get_clean();
    }
}
