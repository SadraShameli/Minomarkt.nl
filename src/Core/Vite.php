<?php

declare(strict_types=1);

namespace App\Core;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use Exception;

final class Vite
{
    private const string PROBE_URL_VARIABLE = 'MINOMARKT_VITE_PROBE_URL';

    private const int PROBE_TIMEOUT_SECONDS = 1;

    private const string MANIFEST_STYLESHEETS = 'css';

    private const string MANIFEST_ASSETS = 'assets';

    private bool $isHot = false;

    private string $server = '';

    private string $buildPath = 'dist';

    private readonly string $rootDir;

    /**
     * @var array<string, mixed>
     */
    private array $manifest = [];

    public function __construct(private readonly JsonHttpClient $http, string $rootDir = '')
    {
        $this->rootDir = $rootDir ?: get_stylesheet_directory();
    }

    private function buildPath(): string
    {
        return implode('/', [$this->rootDir, $this->buildPath]);
    }

    /**
     * @throws Exception
     */
    public function initialize(string|null $buildPath = null, bool $output = true): void
    {
        if ($buildPath) {
            $this->buildPath = $buildPath;
        }

        $hotFile = implode('/', [$this->buildPath(), 'hot']);
        $this->isHot = EnvironmentType::current()->isLocalDevelopment() && file_exists($hotFile);

        if ($this->isHot) {
            $hotContent = file_get_contents($hotFile);

            if ($hotContent === false || empty(trim($hotContent))) {
                throw new Exception('Hot file exists but is empty or unreadable');
            }

            $this->server = trim($hotContent);
            $this->isHot = $this->hotServerAvailable();

            if ($this->isHot) {
                if ($output) {
                    wp_enqueue_script_module('vite-client', $this->server . '/@vite/client', [], null);
                }

                return;
            }
            error_log('[Mino Vite] Development server unavailable; using built assets.');
        }

        if (!file_exists($manifestPath = $this->buildPath() . '/manifest.json')) {
            throw new Exception('No Vite Manifest exists');
        }

        $fileContent = file_get_contents($manifestPath);

        if (empty($fileContent)) {
            throw new Exception('Vite Manifest is empty');
        }

        $this->manifest = json_decode($fileContent, true);
    }

    private function hotServerAvailable(): bool
    {
        $probe = getenv(self::PROBE_URL_VARIABLE);
        $probeUrl = is_string($probe) && $probe !== '' ? $probe : null;
        $response = $this->http->send(new JsonHttpRequest(
            method: 'HEAD',
            url: $probeUrl ?? $this->server . '/@vite/client',
            headers: $probeUrl !== null ? ['Host' => 'localhost'] : [],
            timeoutSeconds: self::PROBE_TIMEOUT_SECONDS,
        ));

        return !is_wp_error($response) && $response->status === 200;
    }

    /**
     * @throws Exception
     */
    public function asset(string $asset): string
    {
        if ($this->isHot) {
            return $this->server . '/' . ltrim($asset, '/');
        }

        if (!array_key_exists($asset, $this->manifest)) {
            throw new Exception('Unknown Vite build asset: ' . $asset);
        }

        $entry = $this->manifest[$asset];
        $file = is_array($entry) ? ($entry['file'] ?? null) : null;
        if (!is_string($file)) {
            throw new Exception('Vite build asset has no file: ' . $asset);
        }

        return $this->builtUrl($file);
    }

    public function hasAsset(string $asset): bool
    {
        return $this->isHot || isset($this->manifest[$asset]);
    }

    /**
     * @return list<VitePreload>
     */
    public function preloads(string $asset): array
    {
        $entry = $this->isHot ? null : ($this->manifest[$asset] ?? null);
        if (!is_array($entry)) {
            return [];
        }

        $preloads = [];
        if (is_string($entry['file'] ?? null)) {
            $preloads[] = new VitePreload(rel: 'modulepreload', href: $this->builtUrl($entry['file']), crossorigin: true);
        }

        foreach ($this->files($entry, self::MANIFEST_STYLESHEETS) as $stylesheet) {
            $preloads[] = new VitePreload(rel: 'preload', href: $this->builtUrl($stylesheet), as: 'style', crossorigin: true);
        }

        foreach ($this->files($entry, self::MANIFEST_ASSETS) as $file) {
            if (str_ends_with($file, '.woff2')) {
                $preloads[] = new VitePreload(
                    rel: 'preload',
                    href: $this->builtUrl($file),
                    as: 'font',
                    type: 'font/woff2',
                    crossorigin: true,
                );
            }
        }

        return $preloads;
    }

    /**
     * @param array<array-key, mixed> $entry
     * @return list<string>
     */
    private function files(array $entry, string $key): array
    {
        $files = $entry[$key] ?? null;

        return is_array($files) ? array_values(array_filter($files, is_string(...))) : [];
    }

    private function builtUrl(string $file): string
    {
        $rootUri = $this->rootDir === get_stylesheet_directory()
            ? get_stylesheet_directory_uri()
            : plugins_url('', $this->rootDir . '/plugin.php');

        return implode('/', [$rootUri, $this->buildPath, $file]);
    }
}
