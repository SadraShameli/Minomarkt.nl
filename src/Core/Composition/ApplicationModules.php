<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Core\Config\OptionsRepository;
use App\Core\Vite;
use App\Core\Http\JsonHttpClient;
use App\ThirdParty\Google\OAuth\GoogleConnectionStore;

final class ApplicationModules
{
    public static function registry(): ModuleRegistry
    {
        $google = new GoogleComposition(OptionsRepository::instance(), new JsonHttpClient(), new GoogleConnectionStore());
        $printing = new PrintingComposition(new Vite(new JsonHttpClient()));
        $admin = new AdminModule($printing->dispatcher->receipts, $google);

        return (new ModuleRegistry())
            ->register(new ServicesModule($google, $printing))
            ->register(new AccountModule())
            ->register(new RestModule($printing))
            ->register($admin)
            ->register(new CliModule($admin, $google));
    }
}
