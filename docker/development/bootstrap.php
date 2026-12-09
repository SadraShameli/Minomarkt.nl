<?php

declare(strict_types=1);

$root = dirname(__DIR__, 2);
$autoload = $root . '/vendor/autoload.php';
if (is_file($autoload)) {
    require_once $autoload;
} else {
    spl_autoload_register(static function (string $class) use ($root): void {
        $prefix = 'App\\Development\\';
        if (!str_starts_with($class, $prefix)) {
            return;
        }
        $path = $root . '/src/Development/' . substr($class, strlen($prefix)) . '.php';
        if (is_file($path)) {
            require_once $path;
        }
    });
}
