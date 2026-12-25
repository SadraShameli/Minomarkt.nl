<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

final readonly class PostTexts
{
    /** @var list<TextChange> */
    private array $changes;

    public function __construct(
        private int $postId,
        TextChange ...$changes,
    ) {
        $this->changes = array_values($changes);
    }

    /**
     * @return list<string>
     */
    public function pending(): array
    {
        $title = html_entity_decode(get_the_title($this->postId), ENT_QUOTES | ENT_HTML5);
        $lines = [];
        foreach (TextPlace::cases() as $place) {
            $text = $place->read($this->postId);
            foreach ($this->changesIn($place) as $change) {
                $changed = $change->applyTo($text);
                if ($changed !== $text) {
                    $lines[] = sprintf('%s: %s', $title, $change->summary());
                }
                $text = $changed;
            }
        }

        return $lines;
    }

    public function run(): void
    {
        foreach (TextPlace::cases() as $place) {
            $text = $place->read($this->postId);
            $changed = array_reduce($this->changesIn($place), static fn (string $current, TextChange $change): string => $change->applyTo($current), $text);
            if ($changed !== $text) {
                $place->write($this->postId, $changed);
            }
        }
    }

    /**
     * @return list<TextChange>
     */
    private function changesIn(TextPlace $place): array
    {
        return array_values(array_filter($this->changes, static fn (TextChange $change): bool => $change->place === $place));
    }
}
