<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\PermissionGate;
use App\Admin\Interaction\InteractionRouter;
use App\Admin\Screen\ScreenRegistry;
use App\Rest\ChatWebhookController;
use App\ThirdParty\Notifications\Chat\ChatPresenterRegistry;
use App\ThirdParty\Notifications\Chat\ChatTransportRegistry;

final class ChatPlatforms
{
    public static function boot(AdminServices $services, AdminActionRegistry $actions, ScreenRegistry $screens): void
    {
        $presenters = new ChatPresenterRegistry();
        $transports = new ChatTransportRegistry();

        foreach ($services->notifications->chatPlatforms as $module) {
            $presenters->register($module->presenter());
            $transports->register($module->transport());

            foreach ($module->notifiers() as $notifier) {
                $services->notifications->chatNotifications->register($notifier);
            }
        }

        $router = new InteractionRouter(
            $services->notifications->administrators,
            new PermissionGate(),
            $actions,
            $screens,
            $services->executor,
            $presenters,
            $transports,
            $services->notifications->chatNotifications,
        );

        foreach ($services->notifications->chatPlatforms as $module) {
            foreach ($module->unmigratedHandlers() as $handler) {
                $router->delegateUnmigrated($handler);
            }

            (new ChatWebhookController($module->webhookAdapter(), $router))->boot();
        }
    }
}
