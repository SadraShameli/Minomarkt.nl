<?php

declare(strict_types=1);

namespace App\Development;

final readonly class DevelopmentEnvironment
{
    public const string FILE_NAME = '.env.development.local';

    public function __construct(private string $root)
    {
    }

    public function run(DevelopmentEnvironmentCommand $command): string
    {
        $ports = $this->load($command === DevelopmentEnvironmentCommand::Reset);

        return match ($command) {
            DevelopmentEnvironmentCommand::Ensure => '',
            DevelopmentEnvironmentCommand::Reset, DevelopmentEnvironmentCommand::Urls => $ports->urls(),
            DevelopmentEnvironmentCommand::HttpUrl => $ports->url(DevelopmentPort::Http) . "\n",
            DevelopmentEnvironmentCommand::ViteUrl => $ports->url(DevelopmentPort::Vite) . "\n",
            DevelopmentEnvironmentCommand::SiteUrl => DevelopmentSite::url() . "\n",
            DevelopmentEnvironmentCommand::SiteHost => DevelopmentSite::HOST . "\n",
            DevelopmentEnvironmentCommand::LoopbackAddress => DevelopmentSite::LOOPBACK_ADDRESS . "\n",
            DevelopmentEnvironmentCommand::VitePublicUrl => DevelopmentSite::viteUrl() . "\n",
            DevelopmentEnvironmentCommand::VitePath => DevelopmentSite::VITE_PATH . "\n",
        };
    }

    public function ports(): DevelopmentPorts
    {
        return $this->load(false);
    }

    private function load(bool $reset): DevelopmentPorts
    {
        $file = fopen($this->root . '/' . self::FILE_NAME, 'c+');
        if ($file === false) {
            throw new DevelopmentEnvironmentFailed('cannot open the port settings');
        }
        try {
            if (!flock($file, LOCK_EX)) {
                throw new DevelopmentEnvironmentFailed('cannot lock the port settings');
            }
            $contents = stream_get_contents($file);
            if ($contents === false) {
                throw new DevelopmentEnvironmentFailed('cannot read the port settings');
            }
            $sockets = [];
            try {
                $ports = !$reset && trim($contents) !== ''
                    ? $this->parse($contents, $sockets)
                    : new DevelopmentPorts($this->allocate($sockets), $this->allocate($sockets), $this->allocate($sockets), $this->allocate($sockets));
                $environment = $ports->environment();
                if ($environment !== $contents && (!rewind($file) || !ftruncate($file, 0) || fwrite($file, $environment) !== strlen($environment) || !fflush($file))) {
                    throw new DevelopmentEnvironmentFailed('cannot save the port settings');
                }

                return $ports;
            } finally {
                foreach ($sockets as $socket) {
                    fclose($socket);
                }
            }
        } finally {
            fclose($file);
        }
    }

    /** @param list<resource> $sockets */
    private function parse(string $contents, array &$sockets): DevelopmentPorts
    {
        $values = [];
        foreach (explode("\n", $contents) as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            $parts = explode('=', $line, 2);
            $key = trim($parts[0]);
            $value = trim($parts[1] ?? '');
            if (DevelopmentPort::tryFrom($key) === null || isset($values[$key]) || !ctype_digit($value)) {
                throw new DevelopmentEnvironmentFailed('invalid port settings; use make dev-ports-reset to select new ports');
            }
            $values[$key] = (int) $value;
        }
        if (!isset($values[DevelopmentPort::Https->value])) {
            do {
                $https = $this->allocate($sockets);
            } while (in_array($https, $values, true));
            $values[DevelopmentPort::Https->value] = $https;
        }
        foreach (DevelopmentPort::cases() as $service) {
            if (!isset($values[$service->value])) {
                throw new DevelopmentEnvironmentFailed('missing port settings; use make dev-ports-reset to select new ports');
            }
        }

        return new DevelopmentPorts(
            $values[DevelopmentPort::Http->value],
            $values[DevelopmentPort::Vite->value],
            $values[DevelopmentPort::PhpMyAdmin->value],
            $values[DevelopmentPort::Https->value],
        );
    }

    /**
     * @param list<resource> $sockets
     */
    private function allocate(array &$sockets): int
    {
        $socket = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        if ($socket === false) {
            throw new DevelopmentEnvironmentFailed('cannot select an available loopback port');
        }
        $sockets[] = $socket;
        $address = stream_socket_get_name($socket, false);
        $port = $address !== false ? parse_url('tcp://' . $address, PHP_URL_PORT) : null;
        if (!is_int($port)) {
            throw new DevelopmentEnvironmentFailed('cannot read the selected port');
        }

        return $port;
    }
}
