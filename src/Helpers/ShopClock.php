<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class ShopClock implements \JsonSerializable
{
    private function __construct(
        private int $offset,
        private ?int $changesAt,
        private int $offsetAfterChange,
    ) {
    }

    public static function now(): self
    {
        return self::at(current_datetime());
    }

    public static function at(\DateTimeImmutable $moment): self
    {
        $now = $moment->getTimestamp();
        $offset = $moment->getOffset();
        $transitions = $moment->getTimezone()->getTransitions($now, $moment->modify('+1 year')->getTimestamp()) ?: [];
        $change = array_find($transitions, static fn (array $transition): bool => $transition['ts'] > $now);

        return new self($offset, $change['ts'] ?? null, $change['offset'] ?? $offset);
    }

    /**
     * @return array{offset: int, changesAt: int|null, offsetAfterChange: int}
     */
    public function jsonSerialize(): array
    {
        return ['offset' => $this->offset, 'changesAt' => $this->changesAt, 'offsetAfterChange' => $this->offsetAfterChange];
    }
}
