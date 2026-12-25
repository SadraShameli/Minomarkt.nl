<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

final readonly class ContentUpgradeReport
{
    /**
     * @param list<string> $changes
     * @param list<string> $skipped
     */
    public function __construct(
        public array $changes,
        public array $skipped = [],
    ) {
    }

    public function and(self $other): self
    {
        return new self([...$this->changes, ...$other->changes], [...$this->skipped, ...$other->skipped]);
    }

    /**
     * @return list<string>
     */
    public function skippedLines(): array
    {
        return array_map(
            static fn (string $line): string => sprintf(__('Overgeslagen: %s Draai na het herstellen "wp mino content upgrade --again".', 'minomarkt'), $line),
            $this->skipped,
        );
    }
}
