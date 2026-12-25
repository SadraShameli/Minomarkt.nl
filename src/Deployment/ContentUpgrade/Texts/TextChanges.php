<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class TextChanges
{
    /** @var array<string, non-empty-list<TextChange>> */
    private array $perPlace;

    public function __construct(TextChange ...$changes)
    {
        $perPlace = [];
        foreach ($changes as $change) {
            $perPlace[$change->place->label()][] = $change;
        }
        $this->perPlace = $perPlace;
    }

    /**
     * @return list<string>
     */
    public function pending(): array
    {
        return array_merge(...array_map(static fn (array $changes): array => PlacedText::after($changes)->changes ?? [], array_values($this->perPlace)));
    }

    /**
     * @return list<string>
     */
    public function skipped(): array
    {
        return array_merge(...array_map(static fn (array $changes): array => PlacedText::after($changes)->skipped ?? [], array_values($this->perPlace)));
    }

    public function run(): void
    {
        foreach ($this->perPlace as $changes) {
            PlacedText::after($changes)?->save();
        }
    }
}
