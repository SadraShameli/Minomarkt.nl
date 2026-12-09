<?php

declare(strict_types=1);

namespace App\Admin\Action\Chat;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\Notifications\Chat\ChatEndpointStatus;

final readonly class WebhookResyncOutcome implements AdminActionOutcome
{
    /**
     * @param list<ChatEndpointStatus> $endpoints
     */
    public function __construct(public array $endpoints)
    {
    }

    public function registered(): int
    {
        return count(array_filter($this->endpoints, static fn (ChatEndpointStatus $endpoint): bool => $endpoint->registered));
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'registered' => (string) $this->registered(),
            'total' => (string) count($this->endpoints),
            'endpoints' => implode('; ', array_map(static fn (ChatEndpointStatus $endpoint): string => $endpoint->describe(), $this->endpoints)),
        ];
    }
}
