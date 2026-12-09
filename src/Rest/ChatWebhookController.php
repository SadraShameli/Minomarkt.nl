<?php

declare(strict_types=1);

namespace App\Rest;

use App\Admin\Interaction\Ack;
use App\Admin\Interaction\ChatWebhookEvent;
use App\Admin\Interaction\ChatWebhookEventKind;
use App\Admin\Interaction\InteractionRouter;
use App\Helpers\DeferredSideEffects;
use App\ThirdParty\Notifications\Chat\ChatWebhookAdapter;

final class ChatWebhookController extends BaseController
{
    public function __construct(
        private readonly ChatWebhookAdapter $adapter,
        private readonly InteractionRouter $router,
    ) {
    }

    public function registerRoutes(): void
    {
        $this->route($this->adapter->routePattern(), [
            'methods' => 'POST',
            'permission_callback' => '__return_true',
            'callback' => [$this, 'handle'],
        ]);
    }

    public function handle(\WP_REST_Request $request): \WP_REST_Response
    {
        $rejected = $this->adapter->guard($request);
        if ($rejected !== null) {
            return $rejected;
        }

        $event = ChatWebhookEvent::ignore();
        DeferredSideEffects::begin();

        try {
            $event = $this->adapter->normalize($request);

            return $this->adapter->respond($event, $this->dispatch($event));
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino %s webhook] dispatch error: %s', $this->adapter->platform()->label(), $e->getMessage()));
        } finally {
            DeferredSideEffects::flush();
        }

        return $this->adapter->respond($event, null);
    }

    private function dispatch(ChatWebhookEvent $event): ?Ack
    {
        if ($event->kind === ChatWebhookEventKind::Interaction && $event->interaction !== null) {
            return $this->router->resolve($event->interaction);
        }

        if ($event->kind === ChatWebhookEventKind::SystemNotice && $event->systemNotice !== null) {
            $this->router->acknowledgeSystemNotice($event->systemNotice);
        }

        return null;
    }
}
