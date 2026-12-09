<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final class MessageBudget
{
    private const SUFFIX = "\n<i>…ingekort</i>";

    public static function trim(string $html, int $max = 4096): string
    {
        if (mb_strlen($html) <= $max) {
            return $html;
        }

        $budget = max(0, $max - mb_strlen(self::SUFFIX));
        $truncated = self::closeAtTagBoundary(mb_substr($html, 0, $budget));

        return $truncated . self::SUFFIX;
    }

    private static function closeAtTagBoundary(string $html): string
    {
        $lastOpen = mb_strrpos($html, '<');
        $lastClose = mb_strrpos($html, '>');

        if ($lastOpen !== false && ($lastClose === false || $lastOpen > $lastClose)) {
            $html = mb_substr($html, 0, $lastOpen);
        }

        return self::closeOpenTags($html);
    }

    private static function closeOpenTags(string $html): string
    {
        $stack = [];
        if (preg_match_all('/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/', $html, $matches, PREG_SET_ORDER) === false) {
            return $html;
        }

        foreach ($matches as $match) {
            $tag = strtolower($match[2]);
            if ($match[1] === '') {
                $stack[] = $tag;
            } elseif ($stack !== [] && end($stack) === $tag) {
                array_pop($stack);
            }
        }

        foreach (array_reverse($stack) as $tag) {
            $html .= '</' . $tag . '>';
        }

        return $html;
    }
}
