# GLOBORA Search — SearXNG service

This is the self-hosted, no-provider-API-key search backend configuration for GLOBORA Search.

## Local smoke test

Requirements: Docker Engine and the Docker Compose plugin.

1. Generate a private secret locally (do not commit or share it):
   `export SEARXNG_SECRET="$(openssl rand -hex 32)"`
2. Start the service from this directory:
   `docker compose up -d`
3. Check the HTML page:
   `curl -I http://127.0.0.1:8080/`
4. Check the JSON API:
   `curl --get 'http://127.0.0.1:8080/search' --data-urlencode 'q=GLOBORA' --data-urlencode 'format=json'`

The JSON format is explicitly enabled in `settings.yml`. SearXNG returns HTTP 403 for JSON requests when that format is not enabled.

## Connect the Vercel application

Set `SEARXNG_BASE_URL` in the GLOBORA Search Vercel project to the HTTPS URL of a separately hosted SearXNG instance. The Vercel function cannot reach a developer's `localhost` service.

Do not expose this local Docker port to the public internet. Before using a public HTTPS endpoint, put it behind an authenticated or otherwise access-controlled reverse proxy, enable rate limiting, and verify the host's operating costs and terms. No hosting provider or paid plan is configured by this repository change.

## Notes

- SearXNG is a metasearch engine: upstream search engines receive queries from the SearXNG host.
- Provider availability, indexing, language support, and image/video results vary.
- This service does not create a web crawler or guarantee a complete independent index.
- Review the upstream SearXNG documentation before production deployment: https://docs.searxng.org/admin/installation-docker.html
