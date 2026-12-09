<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final class ChatTransportRegistry
{
    /** @var array<string, ChatTransport> */
    private array $transports = [];

    public function register(ChatTransport $transport): self
    {
        $this->transports[$transport->platform()->value] = $transport;

        return $this;
    }

    public function for(ChatPlatform $platform): ChatTransport
    {
        return $this->transports[$platform->value]
            ?? throw new \LogicException(sprintf('No chat transport registered for %s.', $platform->label()));
    }
}
