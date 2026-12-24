<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfiledFunction implements \JsonSerializable
{
    public function __construct(
        public int $ownMicros,
        public int $totalMicros,
        public ?int $calls,
    ) {
    }

    /**
     * @param array<mixed> $values
     */
    public static function fromArray(array $values): self
    {
        return new self((int) ($values[0] ?? 0), (int) ($values[1] ?? 0), isset($values[2]) ? (int) $values[2] : null);
    }

    /**
     * @return array{int, int, int|null}
     */
    public function jsonSerialize(): array
    {
        return [$this->ownMicros, $this->totalMicros, $this->calls];
    }
}
