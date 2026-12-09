<?php

declare(strict_types=1);

namespace App\Admin\Actor;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class ActorIdentity
{
    public function __construct(
        public ActorChannel $channel,
        public ?ChatPlatform $platform,
        public string $externalId,
        public string $displayName,
        public ?AdminRole $role,
    ) {
    }

    public static function fromChat(ChatPlatform $platform, string $externalId, string $displayName, ?AdminRole $role): self
    {
        return new self(
            channel: ActorChannel::Chat,
            platform: $platform,
            externalId: $externalId,
            displayName: $displayName,
            role: $role,
        );
    }

    public static function fromCli(string $login, ?AdminRole $role = AdminRole::Owner): self
    {
        return new self(
            channel: ActorChannel::Cli,
            platform: null,
            externalId: $login,
            displayName: $login,
            role: $role,
        );
    }

    public function isSameActor(self $other): bool
    {
        return $this->channel === $other->channel
            && $this->platform === $other->platform
            && $this->externalId !== ''
            && hash_equals($this->externalId, $other->externalId);
    }

    public function via(): string
    {
        return $this->platform?->label() ?? $this->channel->label();
    }

    public function key(): string
    {
        return implode(':', [$this->channel->value, $this->platform->value ?? '', $this->externalId]);
    }
}
