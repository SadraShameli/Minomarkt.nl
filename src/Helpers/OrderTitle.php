<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class OrderTitle
{
    private const LINES = 2;

    private const LONGEST_LINE = 60;

    private const UNLIMITED = 9999;

    private const PAIR = 2;

    /**
     * @param list<OrderTitleVariant> $variants
     */
    public function __construct(
        public string $full,
        public array $variants,
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $names = [];
        foreach ($order->get_items() as $item) {
            $name = html_entity_decode(wp_strip_all_tags((string) $item->get_name()), ENT_QUOTES, 'UTF-8');
            if ($name !== '') {
                $names[$name] = $name;
            }
        }

        return $names === []
            ? self::fromNames([sprintf(__('Bestelling #%s', 'minomarkt'), (string) $order->get_order_number())])
            : self::fromNames(array_values($names));
    }

    /**
     * @param non-empty-list<string> $names
     */
    public static function fromNames(array $names): self
    {
        $full = self::enumerate($names);
        $variants = [];
        $fitsUntil = self::UNLIMITED;

        $fewest = count($names) === self::PAIR ? self::PAIR : 1;

        for ($shown = count($names); $shown >= $fewest; $shown--) {
            $text = $shown === count($names)
                ? $full
                : sprintf(__('%1$s en nog %2$d', 'minomarkt'), implode(', ', array_slice($names, 0, $shown)), count($names) - $shown);
            $fitsFrom = $shown === $fewest ? 0 : self::shortestLine($text);
            if ($fitsFrom >= $fitsUntil || $fitsFrom > self::LONGEST_LINE) {
                continue;
            }

            $variants[] = new OrderTitleVariant($text, $fitsFrom, $fitsUntil);
            $fitsUntil = $fitsFrom;
        }

        return new self($full, $variants);
    }

    /**
     * @param non-empty-list<string> $names
     */
    private static function enumerate(array $names): string
    {
        $last = array_pop($names);

        return $names === [] ? $last : sprintf(__('%1$s en %2$s', 'minomarkt'), implode(', ', $names), $last);
    }

    private static function shortestLine(string $text): int
    {
        $words = array_map(mb_strlen(...), explode(' ', $text));
        $length = max([...$words, intdiv(mb_strlen($text), self::LINES)]);
        while (self::lineCount($words, $length) > self::LINES) {
            $length++;
        }

        return $length;
    }

    /**
     * @param array<int, int> $words
     */
    private static function lineCount(array $words, int $length): int
    {
        $lines = 1;
        $used = 0;
        foreach ($words as $word) {
            $needed = $used === 0 ? $word : $used + 1 + $word;
            if ($needed > $length) {
                $lines++;
                $needed = $word;
            }
            $used = $needed;
        }

        return $lines;
    }
}
