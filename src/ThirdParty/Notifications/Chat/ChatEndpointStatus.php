<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class ChatEndpointStatus
{
    public function __construct(
        public ChatPlatform $platform,
        public string $endpoint,
        public string $url,
        public bool $registered,
        public ?int $pendingUpdates = null,
        public string $detail = '',
    ) {
    }

    public function describe(): string
    {
        $parts = [
            sprintf('%s · %s', $this->platform->label(), $this->endpoint),
            $this->registered ? __('gekoppeld', 'minomarkt') : __('niet gekoppeld', 'minomarkt'),
        ];

        if ($this->pendingUpdates !== null) {
            $parts[] = sprintf(__('%d wachtend', 'minomarkt'), $this->pendingUpdates);
        }

        if ($this->detail !== '') {
            $parts[] = $this->detail;
        }

        return implode(' · ', $parts);
    }
}
