<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\Ack;
use App\Admin\Interaction\ChatWebhookEvent;

interface ChatWebhookAdapter
{
    public function platform(): ChatPlatform;

    public function routePattern(): string;

    public function guard(\WP_REST_Request $request): ?\WP_REST_Response;

    public function normalize(\WP_REST_Request $request): ChatWebhookEvent;

    public function respond(ChatWebhookEvent $event, ?Ack $ack): \WP_REST_Response;
}
