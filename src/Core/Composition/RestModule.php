<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Rest\FreshAnswers;
use App\Rest\MeasuringRefusalController;
use App\Rest\NewsletterWebhookController;
use App\Rest\PickupSlotsController;
use App\Rest\PostcodeController;
use App\Rest\PrintConsoleController;
use App\Rest\PrintConnectorController;
use App\Rest\ProductOptionsController;
use App\Rest\WishlistController;

final class RestModule extends Module
{
    public function __construct(private readonly PrintingComposition $printing)
    {
    }

    public function boot(): void
    {
        (new FreshAnswers())->boot();
        (new MeasuringRefusalController())->boot();
        (new NewsletterWebhookController())->boot();
        (new PickupSlotsController())->boot();
        (new PostcodeController())->boot();
        (new PrintConsoleController($this->printing->dispatcher))->boot();
        (new PrintConnectorController($this->printing->dispatcher))->boot();
        (new ProductOptionsController())->boot();
        (new WishlistController())->boot();
    }
}
