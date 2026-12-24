<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Helpers\TimeRange;

final class PlainText
{
    public static function fromHtml(string $html): string
    {
        return trim(html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    public static function price(float $amount, string $currency = ''): string
    {
        $args = $currency !== '' ? ['currency' => $currency] : [];

        return self::fromHtml((string) wc_price($amount, $args));
    }

    public static function date(\DateTimeInterface $date): string
    {
        return (string) wp_date('j M Y', $date->getTimestamp());
    }

    public static function dateTime(\DateTimeInterface $date): string
    {
        return (string) wp_date('j M Y H:i', $date->getTimestamp());
    }

    public static function dateSpan(\DateTimeInterface $start, \DateTimeInterface $end): string
    {
        $from = self::date($start);
        $until = self::date($end);

        return $from === $until ? $from : sprintf(__('%1$s t/m %2$s', 'minomarkt'), $from, $until);
    }

    public static function dateTimeRange(\DateTimeInterface $start, ?\DateTimeInterface $end): string
    {
        $from = self::dateTime($start);
        if ($end === null) {
            return $from;
        }

        $until = self::date($start) === self::date($end)
            ? (string) wp_date('H:i', $end->getTimestamp())
            : self::dateTime($end);

        return TimeRange::join($from, $until);
    }

    public static function truncate(string $text, int $maxLength): string
    {
        return mb_strlen($text, 'UTF-8') > $maxLength
            ? mb_substr($text, 0, max(0, $maxLength - 1), 'UTF-8') . '…'
            : $text;
    }
}
