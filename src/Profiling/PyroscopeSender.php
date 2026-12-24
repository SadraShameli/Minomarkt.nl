<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class PyroscopeSender
{
    private const string VARIABLE = 'MINO_PYROSCOPE_URL';

    private const string VERSION_FILE = '/.release-revision';

    private const string APPLICATION = 'minomarkt.%s{address=%s,kind=%s,environment=%s,version=%s}';

    private const int TIMEOUT_MS = 1500;

    private const int VERSION_LENGTH = 12;

    private function __construct(private string $url)
    {
    }

    public static function fromEnvironment(): ?self
    {
        $url = getenv(self::VARIABLE);

        return is_string($url) && $url !== '' && function_exists('curl_init') ? new self(rtrim($url, '/')) : null;
    }

    public function send(Profile $profile, int $periodMs): void
    {
        $period = $periodMs * 1000;
        $lines = [];
        foreach ($profile->measurement->stacks as $stack => $micros) {
            $lines[] = $stack . ' ' . max(1, intdiv($micros, $period));
        }
        if ($lines === []) {
            return;
        }

        $request = curl_init($this->url . '/ingest?' . http_build_query([
            'name' => sprintf(self::APPLICATION, $profile->clock->value, strtr($profile->address, ['{' => ':', '}' => '', ',' => ' ']), $profile->kind->value, wp_get_environment_type(), self::version()),
            'from' => $profile->recordedAt - intdiv($profile->durationMicros(), 1_000_000) - 1,
            'until' => $profile->recordedAt,
            'format' => 'folded',
            'sampleRate' => intdiv(1000, $periodMs),
            'spyName' => 'phpspy',
        ]));
        if ($request === false) {
            return;
        }

        curl_setopt_array($request, [
            CURLOPT_POSTFIELDS => implode("\n", $lines),
            CURLOPT_HTTPHEADER => ['Content-Type: text/plain'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT_MS => self::TIMEOUT_MS,
            CURLOPT_NOSIGNAL => true,
        ]);
        curl_exec($request);
    }

    private static function version(): string
    {
        $file = get_template_directory() . self::VERSION_FILE;
        $revision = is_file($file) ? trim((string) file_get_contents($file)) : '';

        return ctype_xdigit($revision) ? substr($revision, 0, self::VERSION_LENGTH) : 'local';
    }
}
