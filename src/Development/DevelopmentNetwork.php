<?php

declare(strict_types=1);

namespace App\Development;

final readonly class DevelopmentNetwork
{
    private const string HOSTS_PATH = '/etc/hosts';
    private const string MACOS = 'Darwin';
    private const string LINUX = 'Linux';
    private const string PF_ANCHOR = 'com.apple/minomarkt';

    public function __construct(private string $root)
    {
    }

    public function run(DevelopmentNetworkCommand $command): void
    {
        if (!in_array(PHP_OS_FAMILY, [self::MACOS, self::LINUX], true)) {
            throw new DevelopmentNetworkFailed('automatic setup supports macOS and Linux');
        }
        if ($command === DevelopmentNetworkCommand::Configure) {
            $this->configure();

            return;
        }
        if ($this->ready() && $this->forwardingReady()) {
            return;
        }
        fwrite(STDERR, 'Preparing ' . DevelopmentSite::HOST . ' on ' . DevelopmentSite::LOOPBACK_ADDRESS . "; administrator access may be requested.\n");
        DevelopmentProcess::run(['sudo', PHP_BINARY, $this->root . '/docker/development/network.php', DevelopmentNetworkCommand::Configure->value]);
        if (!$this->ready()) {
            throw new DevelopmentNetworkFailed('the hostname or loopback address was not configured');
        }
    }

    private function ready(): bool
    {
        $contents = file_get_contents(self::HOSTS_PATH);
        if ($contents === false) {
            throw new DevelopmentNetworkFailed('cannot read the hosts file');
        }

        return $contents === $this->hostsContents($contents) && $this->hasLoopbackAddress();
    }

    private function hasLoopbackAddress(): bool
    {
        if (PHP_OS_FAMILY === self::LINUX) {
            return true;
        }
        $interfaces = DevelopmentProcess::run(['/sbin/ifconfig', 'lo0']);

        return preg_match('/\binet ' . preg_quote(DevelopmentSite::LOOPBACK_ADDRESS, '/') . '\s/', $interfaces) === 1;
    }

    private function configure(): void
    {
        if (!function_exists('posix_geteuid') || posix_geteuid() !== 0) {
            throw new DevelopmentNetworkFailed('configuration requires administrator access');
        }
        if (!$this->hasLoopbackAddress()) {
            DevelopmentProcess::run(['/sbin/ifconfig', 'lo0', 'alias', DevelopmentSite::LOOPBACK_ADDRESS, '255.255.255.255']);
        }
        $file = fopen(self::HOSTS_PATH, 'r+');
        if ($file === false) {
            throw new DevelopmentNetworkFailed('cannot open the hosts file');
        }
        try {
            if (!flock($file, LOCK_EX)) {
                throw new DevelopmentNetworkFailed('cannot lock the hosts file');
            }
            $contents = stream_get_contents($file);
            if ($contents === false) {
                throw new DevelopmentNetworkFailed('cannot read the hosts file');
            }
            $updated = $this->hostsContents($contents);
            if ($updated !== $contents && (!rewind($file) || fwrite($file, $updated) !== strlen($updated) || !ftruncate($file, strlen($updated)) || !fflush($file))) {
                throw new DevelopmentNetworkFailed('cannot update the hosts file');
            }
        } finally {
            fclose($file);
        }
        if (PHP_OS_FAMILY === self::MACOS) {
            DevelopmentProcess::run(['/usr/bin/dscacheutil', '-flushcache']);
            DevelopmentProcess::run(['/usr/bin/killall', '-HUP', 'mDNSResponder']);
            $this->configureForwarding();
        }
    }

    private function forwardingReady(): bool
    {
        if (PHP_OS_FAMILY === self::LINUX) {
            return true;
        }
        $socket = @stream_socket_client('tcp://' . DevelopmentSite::LOOPBACK_ADDRESS . ':80', $errorCode, $errorMessage, 1);
        if ($socket === false) {
            return false;
        }
        try {
            stream_set_timeout($socket, 1);
            $request = "GET /__minomarkt/network HTTP/1.1\r\nHost: " . DevelopmentSite::HOST . "\r\nConnection: close\r\n\r\n";
            if (fwrite($socket, $request) !== strlen($request)) {
                return false;
            }
            $response = stream_get_contents($socket, 1024);
            $ports = (new DevelopmentEnvironment($this->root))->ports();

            return $response !== false && str_contains($response, 'X-Minomarkt-Ports: ' . $ports->http . ':' . $ports->https . "\r\n");
        } finally {
            fclose($socket);
        }
    }

    private function configureForwarding(): void
    {
        $anchors = DevelopmentProcess::run(['/sbin/pfctl', '-sn']);
        if (!str_contains($anchors, 'rdr-anchor "com.apple/*"')) {
            throw new DevelopmentNetworkFailed('the macOS system forwarding anchor is unavailable');
        }
        $ports = (new DevelopmentEnvironment($this->root))->ports();
        $rules = 'rdr pass on lo0 inet proto tcp from any to ' . DevelopmentSite::LOOPBACK_ADDRESS . ' port 80 -> 127.0.0.1 port ' . $ports->http . "\n"
            . 'rdr pass on lo0 inet proto tcp from any to ' . DevelopmentSite::LOOPBACK_ADDRESS . ' port 443 -> 127.0.0.1 port ' . $ports->https . "\n";
        DevelopmentProcess::run(['/sbin/pfctl', '-a', self::PF_ANCHOR, '-f', '-'], $rules);
        $status = DevelopmentProcess::run(['/sbin/pfctl', '-si']);
        if (!str_contains($status, 'Status: Enabled')) {
            DevelopmentProcess::run(['/sbin/pfctl', '-E']);
        }
    }

    private function hostsContents(string $contents): string
    {
        $lines = [];
        foreach (explode("\n", rtrim($contents, "\n")) as $line) {
            $segments = explode('#', $line, 2);
            $entry = $segments[0];
            $comment = $segments[1] ?? null;
            $parts = preg_split('/\s+/', trim($entry));
            if ($parts === false || !in_array(DevelopmentSite::HOST, array_slice($parts, 1), true)) {
                $lines[] = $line;

                continue;
            }
            $address = array_shift($parts);
            $aliases = array_values(array_filter($parts, static fn (string $alias): bool => $alias !== DevelopmentSite::HOST));
            if ($aliases !== []) {
                $lines[] = $address . ' ' . implode(' ', $aliases) . ($comment !== null ? ' #' . $comment : '');
            } elseif ($comment !== null) {
                $lines[] = '#' . $comment;
            }
        }
        $lines[] = DevelopmentSite::LOOPBACK_ADDRESS . ' ' . DevelopmentSite::HOST;
        $lines[] = '::ffff:' . DevelopmentSite::LOOPBACK_ADDRESS . ' ' . DevelopmentSite::HOST;

        return implode("\n", $lines) . "\n";
    }
}
