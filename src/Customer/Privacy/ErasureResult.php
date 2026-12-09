<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

final readonly class ErasureResult
{
    /**
     * @param list<string> $messages
     */
    public function __construct(
        public bool $removed,
        public bool $retained,
        public array $messages = [],
    ) {
    }

    public static function none(): self
    {
        return new self(false, false);
    }

    public function merge(self $other): self
    {
        return new self(
            removed: $this->removed || $other->removed,
            retained: $this->retained || $other->retained,
            messages: [...$this->messages, ...$other->messages],
        );
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: list<string>, done: bool}
     */
    public function toArray(): array
    {
        return [
            'items_removed' => $this->removed,
            'items_retained' => $this->retained,
            'messages' => $this->messages,
            'done' => true,
        ];
    }
}
