<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final class ChatNotificationRegistry
{
    /** @var list<ChatNotifierInterface> */
    private array $notifiers = [];

    public function register(ChatNotifierInterface $notifier): void
    {
        $this->notifiers[] = $notifier;
    }

    /**
     * @return list<ChatNotifierInterface>
     */
    public function all(): array
    {
        return $this->notifiers;
    }

    public function dispatch(ChatNotificationPayload $payload): bool
    {
        $delivered = false;

        foreach ($this->notifiers as $notifier) {
            try {
                $outcome = $notifier->deliver($payload);
            } catch (\Throwable $e) {
                error_log(sprintf('[Mino Chat %s] delivery of %s threw %s: %s', $notifier->platform()->label(), $payload->label(), $e::class, $e->getMessage()));
                continue;
            }

            $delivered = $delivered || $outcome->anyDelivered;
            if ($outcome->anyDelivered) {
                ChatHealth::delivered($notifier->platform());
            }

            if ($outcome->failures() > 0) {
                error_log(sprintf('[Mino Chat %s] %d of %d deliveries failed for %s', $notifier->platform()->label(), $outcome->failures(), count($outcome->deliveries), $payload->label()));
            }
        }

        return $delivered;
    }
}
