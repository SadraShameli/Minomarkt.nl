<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class PlacedText
{
    /**
     * @param list<string> $changes
     * @param list<string> $skipped
     */
    private function __construct(
        private TextPlace $place,
        private string $text,
        public array $changes,
        public array $skipped,
    ) {
    }

    /**
     * @param non-empty-list<TextChange> $changes
     */
    public static function after(array $changes): ?self
    {
        $place = $changes[0]->place;
        $text = $place->read();
        if ($text === null) {
            return null;
        }

        $made = [];
        $skipped = [];
        foreach ($changes as $change) {
            $changed = $change->applyTo($text);
            if ($changed === $text) {
                continue;
            }

            $obstacle = $place instanceof ChoosyTextPlace ? $place->obstacleTo($changed) : null;
            if ($obstacle !== null) {
                $skipped[] = sprintf('%s: %s', $place->label(), $obstacle);
                continue;
            }

            $made[] = $change->describe();
            $text = $changed;
        }

        return new self($place, $text, $made, $skipped);
    }

    public function save(): void
    {
        if ($this->changes !== []) {
            $this->place->write($this->text);
        }
    }
}
