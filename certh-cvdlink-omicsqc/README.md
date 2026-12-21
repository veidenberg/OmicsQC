# CVDLink test stack for OmicsQC

This local CERTH test stack provides the CVDLink dashboard, backend, database
and proxy for the OmicsQC Shiny app. Models and inference are not available.

**Use only synthetic or appropriately de-identified test data.** The stack
uses HTTP, lacks production access controls and is not a clinical system.

## Start

Docker must be running. This directory is inside the OmicsQC repository.

```sh
# From certh-cvdlink-omicsqc
docker network inspect certh-cvdlink-test-net >/dev/null 2>&1 || \
  docker network create certh-cvdlink-test-net
test -f .env || cp .env.example .env
docker compose up --build -d

cd ..
docker compose -f compose.cvdlink.yaml up --build -d
docker exec certh-cvdlink-rproxy-integration-test sh -c 'nginx -t && nginx -s reload'
```

Create a test account at [http://localhost](http://localhost), log in and open
**External tools → OmicsQC** at [external tools](http://localhost/external-tools).
The app is also available at
[http://localhost/omicsqc/](http://localhost/omicsqc/). It provides a synthetic
example assay.

The app accepts a TSV assay and an optional TSV linking file, each up to
500 MiB, and an optional YAML rules file up to 1 MiB. It runs one QC job at a
time. Sample and feature filters, validation rules, normality filtering and PCA
options are editable. Downloads include the report, available diagnostics and
settings used. See the [OmicsQC README](../README.md) for input requirements,
rule restrictions and outputs.

## Authentication and storage

The app checks authentication when a session starts and again for downloads.
Downloads also require a session-specific cookie. The test backend does not
revoke tokens at logout, open Shiny sessions are not immediately revoked, and
registry roles are not enforced.

Uploads and outputs are temporary and private to each session. Closing the
session cancels its worker and removes its files; stopping the OmicsQC
container clears its temporary storage. Large assays can need substantially
more memory than their file size.

## Configuration

- `nginx-rproxy/tools/omicsqc.conf` routes requests to OmicsQC.
- `express-backend/external-tools/omicsqc.json` registers it under **External tools**.
- `compose.cvdlink.yaml` in the OmicsQC repository configures the app container
  and its authentication endpoint.

The backend reads tool registrations on each request. To check the registry:

```sh
curl http://localhost/api/v1/external-tools/all
```

Additional tools with category `Quality Control` appear under **External tools**.
Their URLs must be same-origin and root-relative. Set `embed: true` only if a
tool supports same-origin framing without duplicating the dashboard navigation.

After changing a proxy configuration, reload it:

```sh
docker exec certh-cvdlink-rproxy-integration-test sh -c 'nginx -t && nginx -s reload'
```

## Stop

From the OmicsQC repository, stop the app:

```sh
docker compose -f compose.cvdlink.yaml down
```

From this directory, stop the CVDLink stack while keeping accounts and data:

```sh
docker compose down
```

Do not remove the shared network or database for normal cleanup.
