<?php

declare(strict_types=1);

namespace App\Photos;

final readonly class Srcset
{
    private const float FALLBACK_STEP = 1.5;

    /**
     * @param array<int, string> $sources
     */
    private function __construct(private array $sources)
    {
    }

    public static function parse(string $srcset): self
    {
        $sources = [];
        foreach (array_filter(explode(', ', $srcset)) as $source) {
            $sources[(int) substr((string) strrchr($source, ' '), 1)] = $source;
        }
        ksort($sources);

        return new self($sources);
    }

    public function between(int $from, int $upTo): self
    {
        $kept = array_filter($this->sources, static fn (int $width): bool => $width >= $from && $width <= $upTo, ARRAY_FILTER_USE_KEY);

        return new self($kept ?: array_slice($this->sources, -1, preserve_keys: true));
    }

    public function forFallback(): self
    {
        $kept = [];
        $last = 0;
        foreach ($this->sources as $width => $source) {
            if ($width >= $last * self::FALLBACK_STEP || $width === array_key_last($this->sources)) {
                $kept[$width] = $source;
                $last = $width;
            }
        }

        return new self($kept);
    }

    public function text(): string
    {
        return implode(', ', $this->sources);
    }
}
