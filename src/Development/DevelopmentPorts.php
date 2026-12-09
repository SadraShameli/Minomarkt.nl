<?php

declare(strict_types=1);

namespace App\Development;

final readonly class DevelopmentPorts
{
    private const int MIN_PORT = 1024;
    private const int MAX_PORT = 65535;

    public function __construct(public int $http, public int $vite, public int $phpMyAdmin, public int $https)
    {
        $ports = [$http, $vite, $phpMyAdmin, $https];
        if (min($ports) < self::MIN_PORT || max($ports) > self::MAX_PORT || count(array_unique($ports)) !== count($ports)) {
            throw new DevelopmentEnvironmentFailed('ports must be distinct integers between 1024 and 65535');
        }
    }

    public function port(DevelopmentPort $service): int
    {
        return match ($service) {
            DevelopmentPort::Http => $this->http,
            DevelopmentPort::Https => $this->https,
            DevelopmentPort::Vite => $this->vite,
            DevelopmentPort::PhpMyAdmin => $this->phpMyAdmin,
        };
    }

    public function url(DevelopmentPort $service): string
    {
        return ($service === DevelopmentPort::Https ? 'https://' : 'http://') . $service->host() . ':' . $this->port($service);
    }

    public function environment(): string
    {
        return implode("\n", array_map(fn (DevelopmentPort $service): string => $service->value . '=' . $this->port($service), DevelopmentPort::cases())) . "\n";
    }

    public function urls(): string
    {
        return 'WordPress: ' . DevelopmentSite::url() . "\n"
            . 'HTTP: http://' . DevelopmentSite::HOST . "\n"
            . 'Loopback HTTP: ' . $this->url(DevelopmentPort::Http) . "\n"
            . 'Vite: ' . DevelopmentSite::viteUrl() . "\n"
            . 'phpMyAdmin: ' . $this->url(DevelopmentPort::PhpMyAdmin) . "\n"
            . 'Google login: ' . DevelopmentSite::url() . "/account/\n"
            . 'Google callback: ' . $this->url(DevelopmentPort::Http) . '/wp-admin/admin-post.php?action=mino_google_signin_callback' . "\n";
    }
}
