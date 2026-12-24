<?php

declare(strict_types=1);

namespace App\Homepage;

final readonly class DishName
{
    private const int MAX_LINES = 3;

    private const int LINE_LENGTH = 13;

    /**
     * @param list<string> $lines
     */
    private function __construct(
        public array $lines,
        public int $longestLine,
    ) {
    }

    public static function of(string $name): self
    {
        $length = self::LINE_LENGTH;
        do {
            $lines = self::split($name, $length++);
        } while (count($lines) > self::MAX_LINES);

        return new self($lines, max(self::LINE_LENGTH, ...array_map(mb_strlen(...), $lines)));
    }

    /**
     * @return list<string>
     */
    private static function split(string $name, int $length): array
    {
        $lines = [];
        $line = '';
        foreach (explode(' ', $name) as $word) {
            $joined = ltrim($line . ' ' . $word);
            if ($line !== '' && mb_strlen($joined) > $length) {
                $lines[] = $line;
                $joined = $word;
            }
            $line = $joined;
        }
        $lines[] = $line;

        return $lines;
    }
}
