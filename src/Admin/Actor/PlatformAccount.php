<?php

declare(strict_types=1);

namespace App\Admin\Actor;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class PlatformAccount
{
    public function __construct(
        public ChatPlatform $platform,
        public string $externalId,
    ) {
    }

    public function matches(ChatPlatform $platform, string $externalId): bool
    {
        return $externalId !== '' && hash_equals($this->key(), (new self($platform, $externalId))->key());
    }

    public function key(): string
    {
        return $this->platform->value . ':' . $this->externalId;
    }

    public function label(): string
    {
        return sprintf('%s %s', $this->platform->label(), $this->externalId);
    }
}
