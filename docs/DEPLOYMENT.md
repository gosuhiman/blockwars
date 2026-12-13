# Deployment

Blockwars is published at **https://jurek.win/blockwars/**. Keep standalone Pages disabled in this repository.

The [catalog workflow](https://github.com/gosuhiman/jurek.win/actions/workflows/pages.yml) reads main, runs `node tests/smoke.mjs`, and includes `index.html`, `src/` and `vendor/` in the site. Add any new top-level game assets to the Blockwars entry in the catalog's `games.json`.

Check the catalog deployment with `gh run list --repo gosuhiman/jurek.win --workflow pages.yml`. To retry with the latest game revisions, run `gh workflow run pages.yml --repo gosuhiman/jurek.win`.

## GitHub settings

- **gosuhiman/jurek.win → Settings → Pages:** source is "GitHub Actions", custom domain is `jurek.win`, "Enforce HTTPS" is on.
- **Account → Settings → Pages:** `jurek.win` is a verified domain. This stops anyone else from attaching the domain to their own Pages site.

The custom domain is stored in the repository's Pages settings. A `CNAME` file in the repository would be ignored, because the site deploys through Actions.

## DNS (Cloudflare)

The domain is registered at Cloudflare. These records must exist:

| Type | Name | Content | Proxy |
| --- | --- | --- | --- |
| CNAME | `@` | `gosuhiman.github.io` | DNS only |
| CNAME | `www` | `gosuhiman.github.io` | DNS only |
| TXT | `_github-pages-challenge-gosuhiman` | verification code from GitHub | not applicable |

- **Keep the CNAME records on "DNS only".** With the Cloudflare proxy on, GitHub cannot see that the domain points at it, and issuing or renewing the HTTPS certificate can fail.
- **Keep the TXT record.** GitHub re-checks it to keep the domain verified.

## Checking the live site

```
gh api repos/gosuhiman/jurek.win/pages --jq '{cname, https_enforced, protected_domain_state, cert: .https_certificate.state}'
curl -s https://jurek.win/blockwars/src/main.js | cmp - src/main.js
```

The first command should report `jurek.win`, `true`, `verified` and `approved`. The second prints nothing when the published entry file matches the local one. Repeat it for another file under `src/` if you want to check a specific change.
