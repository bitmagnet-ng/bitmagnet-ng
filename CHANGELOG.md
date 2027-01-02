# Changelog

All notable changes to **bitmagnet-ng** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.2] - 2027-01-02

### Security

- Update module github.com/google/cel-go to v0.30.0 [SECURITY] (#99)

### Fixed

- Use valid Renovate rebaseWhen value 'automerging' (#98)

### Changed

- Switch to Renovate and add zero-touch security patch releases (#96)

## [1.0.1] - 2027-01-02

### Security

- Upgraded `github.com/jackc/pgx/v5` to `v5.14.0` (#94), patching three security advisories:
  - `GHSA-w722-7wvf-5whx` (high): `sslmode=verify-ca` without a root certificate (`sslrootcert` / `POSTGRES_SSL_ROOT_CERT_PATH`) previously verified against system roots without checking the server hostname. `verify-ca` without a root certificate now also verifies the hostname (matching `verify-full`); configure `sslrootcert` to keep `verify-ca` behavior when the server hostname does not match the certificate.
  - `GHSA-xj8m-whmx-jxhc` (medium): SQL injection in non-default simple-protocol argument sanitization for unquoted identifiers.
  - `GHSA-6h54-xp68-7vc5` (medium): row injection through oversized `CopyFrom` fields.

### Changed

- Upgraded Go dependencies across `go.mod`, including `github.com/anacrolix/torrent` (`v1.66.2`), `github.com/bits-and-blooms/bloom/v3` (`v3.7.3`, rejecting null/empty bitset JSON that previously panicked on use), `github.com/go-viper/mapstructure/v2` (`v2.6.0`), `github.com/grafana/pyroscope-go/godeltaprof` (`v0.1.13`), `github.com/jedib0t/go-pretty/v6` (`v6.10.0`), `github.com/vektah/gqlparser/v2` (`v2.5.67`), `golang.org/x/crypto` (`v0.62.0`), `golang.org/x/net` (`v0.65.0`), and test dependencies (`ginkgo/v2`, `gomega`) (#93, #94).

## [1.0.0] - 2026-12-22

First stable `bitmagnet-ng` 1.x release, consolidating the React 19 Web UI, VitePress documentation, Prowlarr/RSS/import ingestion, built-in auth/RBAC with JWT revocation, pluggable external/Armiger classifiers, Torznab compound filtering and ID fallback search, background DHT peer refresh, and security/stability hardening verified across `v1.0.0-rc.1` through `v1.0.0-rc.6`.

### Added

- Stripped common tracker prefixes (such as `www.UIndex.org -`) from torrent names before classification and TMDB search matching (#90).

### Fixed

- Added missing `rss_poller` and `prowlarr_crawler` worker labels across all 15 Web UI locales and discovered queue names dynamically in the queue admin/purge and visualization views (#89).

### Compatibility

- Drop-in replacement for upstream `bitmagnet` `v0.10.x` (same binary name, CLI flags, environment variables, XDG paths, HTTP routes, and forward-only PostgreSQL 16/17 migrations). See [docs/reference/compatibility.md](docs/reference/compatibility.md) for 1.x SemVer guarantees.

## [1.0.0-rc.6] - 2026-12-21

### Security

- Redacted `apikey`, `api_key`, and `token` query parameters in Prowlarr HTTP request error messages and logs while preserving wrapped sentinel errors (`errors.Is` / `errors.As`) (#91).

### Fixed

- Removed dead default DHT bootstrap nodes (`dht.anacrolix.link:42069`, `router.bittorrent.cloud:42069`, `router.bitcomet.com:6881`) that repeatedly failed DNS resolution during live soak testing (#91).

## [1.0.0-rc.5] - 2026-12-18

### Added

- Compound Torznab profile filtering (`required_tags`, `excluded_tags`, `min_seeders`, `include_tags`) and native `fallback_title_search` for unlinked torrents on ID queries (#88).
- Tag removal and prefix replacement during torrent reprocessing, plus Armiger `mondrian`/`junk` signals and external `delete_tags` support (#88).
- Opt-in background DHT peer refresh loop (`dht_crawler.peer_refresh_*`) with optional liveness-change classifier reprocessing (#88).

## [1.0.0-rc.4] - 2026-12-18

### Added

- Pluggable batched external HTTP classifiers (`classifier.external.*` / `classify_external` workflow action) supporting the standard `bitmagnet` batch JSON protocol, native `armiger` adapter (`/v1/bitmagnet/classify` batch and `/v1/classify` standalone), and legacy `webhook` single-item protocol (#86).
- Concurrent pre-persistence external classification batching (`allow_pre_persist`) in `internal/dhtcrawler` to block malware or unwanted content types before PostgreSQL persistence (#86).
- Shared generic micro-batcher (`internal/classifier/batcher`) and unified `ClassificationPatch` applicator (`internal/classifier/patch.go`) across `classify_external`, `classify_llm`, and `webhook`, plus `seeders`/`leechers`/`episodes`/`confidence` fields on `webhook` payloads (#86).

### Changed

- Added `time.Duration` decode hook support for structured config slices in `internal/config/configresolver` (#86).
- Re-enabled `goconst`, preserved nil `allXors` in `internal/database/search`, and corrected the `1.0.0-rc.3` Go version note (#85).

## [1.0.0-rc.3] - 2026-12-17

### Security

- Upgraded Docker builder images and GoReleaser/security CI workflows to Go `1.27.5` and Alpine `3.25` (#69, #70, #81), patching Go stdlib HTTP/2, JSON, and multipart advisories (`GO-2026-7037`, `GO-2026-7038`, `GO-2026-7039`, `GO-2026-7049`, `GO-2026-7051`, `GO-2026-7052`) and making `govulncheck` a blocking CI check.
- Upgraded `golang.org/x/net` to `v0.64.0`, `github.com/anacrolix/torrent` to `v1.66.1`, and `github.com/quic-go/quic-go` to `v0.59.1` (#82, #83), resolving all reachable third-party `govulncheck` advisories (`GO-2026-5676`, `GO-2026-6603`, `GO-2026-6610`, `GO-2026-6611`, `GO-2026-6612`, `GO-2026-6617`, `GO-2026-6894`, `GO-2026-7051`, `GO-2026-7052`).

### Changed

- Upgraded core Go dependencies across `go.mod` (Go `1.26.12`, `gorm v1.31.2`, `gorm.io/gen v0.3.29`, `pgx/v5 v5.13.0`, `gin v1.12.0`, `gqlgen v0.17.98`, `goose/v3 v3.30.2`, `anacrolix/dht/v2 v2.25.0`, `anacrolix/missinggo/v2 v2.13.0`, `golang.org/x/crypto v0.61.0`), regenerated DAO/GraphQL/enum/mock outputs, and bumped CI `golangci-lint` to `v2.16.0` (#82, #83).
- Updated `actions/setup-node` to `v7` in CI workflows (#78).

### Fixed

- Added explicit `.Select("*")` to the CTE outer query in `internal/database/query/query.go` for `gorm v1.31` compatibility so embedded `ResultItem.QueryStringRank` is not expanded as a CTE column (#82).

## [1.0.0-rc.2] - 2026-12-16

### Changed

- Updated the `bitmagnet-ng` brand mark, favicons, and React Web UI documentation screenshots to the standalone N/S polar magnet logo.
- Served documentation from `https://bitmagnet-ng.github.io/` (#77) and added search engine and AI agent discoverability metadata, `robots.txt`, `sitemap.xml`, `llms.txt` / `llms-full.txt`, and a migration guide (#79).

## [1.0.0-rc.1] - 2026-12-15

### Added

- Custom `bitmagnet-ng` brand mark, navbar logo component, favicons, and refreshed React Web UI documentation screenshots (#66).
- `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/dependabot.yml`, `docs/reference/compatibility.md` (1.x stability guarantees and PostgreSQL 16/17 support), and VitePress CI build checks (#64, #68, #71).
- Promoted `classifier-1.0.json` and `import-1.0.json` JSON Schemas while retaining `0.1` compatibility aliases (#71).
- Core unit test coverage across `internal/worker`, `internal/torznab`, `internal/queue`, and `internal/app` (#74).
- Live PostgreSQL integration suite (`internal/integration`), upstream `v0.10.x` to `00030` upgrade test across PostgreSQL 16 and 17, and full-stack Playwright E2E smoke test in CI (#75).

### Changed

- Completed Web UI translations across all 14 non-English locales and extended `webui/scripts/check-i18n.mjs` with missing-key, empty-value, and placeholder parity checks (#65).
- Cleaned up upstream repository leftovers, updated `docker-compose.yml` from EOL `grafana/agent` to `grafana/alloy`, and replaced `go install` guidance in `docs/setup/installation.md` with supported binary/Docker/source install paths (#64, #71).
- Pinned Docker base images (`golang:1.26.12-alpine3.24`, `alpine:3.24`), added container `HEALTHCHECK` and uid/gid `1000` user, enabled Docker provenance/SBOM attestations, added `v{{major}}` floating tags, pinned GoReleaser `v2.20.6`, added `windows/arm64` and `freebsd/arm64` targets, and added `govulncheck` + `bun audit` CI checks (#68).

### Security

- Added HTTP security headers middleware (`http_server.security_headers`), tightened default CORS `AllowedHeaders`, and added JWT revocation via `POST /auth/logout`, user disablement, and password changes (#67).

## [0.14.0] - 2026-12-14

### Changed

- Replaced the legacy Angular Web UI with a rewritten React 19 + TypeScript + Tailwind CSS v4 / shadcn/ui + TanStack + Recharts frontend served at `/webui`, while preserving the GraphQL API, `http_server.base_path` support, and existing i18n translations.
- Replaced the legacy Jekyll documentation site with a VitePress site deployed to GitHub Pages.
- Renamed the Go module path to `github.com/bitmagnet-ng/bitmagnet-ng` while preserving the `bitmagnet` binary name, CLI flags, environment variables, and XDG paths.

### Added

- Playwright E2E smoke test suite for the React Web UI.

## [0.13.3] - 2026-12-13

### Fixed

- Used a fresh short-timeout context for DHT crawler metadata fallback and batch cleanup (#57).

## [0.13.2] - 2026-12-13

### Fixed

- Handled `magnet:` HTTP redirects in RSS and Prowlarr feed ingestion and logged item resolution failures (#56).

## [0.13.1] - 2026-12-13

### Fixed

- Made `/debug/pprof` opt-in rather than enabled under the wildcard `http_server.options: ["*"]` and added negative option exclusions (#55).

## [0.13.0] - 2026-12-13

### Added

- Bi-directional Prowlarr crawler with GraphQL status, circuit breaker, and Web UI sync controls.
- Built-in RSS feed poller with persistent feed management and UI configuration.
- Upgraded `/import` API with formal JSON Schema, file-list import, async batch tracking, and on-demand DHT metadata fetch for bare infohashes.
- Incremental NDJSON database export and restore CLI commands.
- Pre-persistence classification and malware/size-bait blocking feeding rejected hashes into the blocking manager.
- Webhook classifier action and opt-in OpenAI-compatible / Ollama LLM fallback classifier for unclassified torrents.
- Optional metadata providers: OMDb, ThePornDB, and MatchLab.
- Direct qBittorrent and Transmission client integrations (`--keys`/Web UI send-to-client).

### Fixed

- Normalized `qbittorrent` and `*_ids` configuration keys with legacy aliases.
- Torznab `<link>`, permalink, `<comments>`, daily episode `MM/dd` queries, season-pack prioritization (`PacksFirst`), and ID-search optimization.
- Deterministic release-name parsing for CJK/anime numbering, multi-language season keywords, TMDB alternative titles/language options, and language detection.

## [0.12.1] - 2026-12-05

### Fixed

- Hardened authentication startup, role enforcement, and proxy configuration validation.

## [0.12.0] - 2026-12-05

### Added

- Built-in authentication with users, API keys, read-only vs. admin roles, and reverse-proxy header authentication (`Remote-User`).
- Numeric range filters for size, seeders, and published/first-seen date.
- Saved searches and custom `/feeds` RSS/Torznab endpoints.
- Bulk delete/reprocess actions across all matching search results.
- On-demand peer/seeder refresh action, persistent sort preference, reverse-proxy `http_server.base_path` support, and matched-file / field-scoped search.

## [0.11.0] - 2026-12-02

### Added

- Dual-stack IPv6 DHT support, unmapped IPv4-in-IPv6 socket handling, DHT rate limits, outgoing connection caps, dead-node pruning, incoming `announce_peer` infohash harvesting, failed-peer caching, and rotating two-generation bloom filters.
- Database size / disk usage threshold controls to pause crawling or prune old/unclassified torrents.
- AV1 video codec detection, Polish (`pl`) Web UI translation, padding-file exclusion, and TMDB `api_key` log redaction.

### Changed

- Refactored `torrent_files` primary key to `(info_hash, index)` for reduced storage footprint.
- Improved `queue_jobs` fetch performance and reclaimed stale queue jobs outside long DB transactions.

## [0.10.1-beta.1] & Prior Upstream History

- Forked from `bitmagnet-io/bitmagnet` (`v0.10.x`). All upstream migrations from `00001` through `00020` remain intact and forward-compatible.
