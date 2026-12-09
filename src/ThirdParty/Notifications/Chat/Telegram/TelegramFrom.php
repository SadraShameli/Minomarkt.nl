<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class TelegramFrom
{
    public function __construct(
        public string $id,
        public string $username,
        public string $firstName,
        public string $lastName,
    ) {
    }

    /**
     * @param array<string, mixed> $from
     */
    public static function fromArray(array $from): self
    {
        return new self(
            id: (string) ($from['id'] ?? ''),
            username: trim((string) ($from['username'] ?? '')),
            firstName: trim((string) ($from['first_name'] ?? '')),
            lastName: trim((string) ($from['last_name'] ?? '')),
        );
    }

    public function displayName(): string
    {
        if ($this->username !== '') {
            return $this->username;
        }

        $name = trim($this->firstName . ' ' . $this->lastName);

        return $name !== '' ? $name : ($this->id !== '' ? $this->id : 'staff');
    }
}
