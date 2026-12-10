# Deployment

The game is published at **https://jurek.win/** by GitHub Pages. Every push to `main` deploys automatically.

## How a deploy works

`.github/workflows/pages.yml` runs on every push to `main`, and can also be started by hand from the Actions tab.

1. **build** runs `node tests/smoke.mjs` (a failing check stops the release), then copies `index.html`, `src/` and `vendor/` into `_site` and uploads that as the Pages artifact. Nothing else in the repository is published.
2. **deploy** publishes the artifact with `actions/deploy-pages`.

The two steps are separate jobs on purpose. In a single job the deploy step once failed with "No artifacts named github-pages were found", because the artifact it had just uploaded was not visible yet. If that error ever returns, re-run the workflow.

To check a deploy:

```
gh run list --repo gosuhiman/blockwars --limit 3
gh run watch <run-id> --repo gosuhiman/blockwars --exit-status
```

A new game file or folder (for example images or sounds) must be added to the "Collect game files" step, or it will work locally and be missing on the site.

## GitHub settings

- **Repository → Settings → Pages:** source is "GitHub Actions", custom domain is `jurek.win`, "Enforce HTTPS" is on.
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

## Addresses

- `https://jurek.win/` serves the game.
- `http://jurek.win/`, `https://www.jurek.win/` and `https://gosuhiman.github.io/blockwars/` redirect to it.

The HTTPS certificate is issued and renewed by GitHub. After a domain or certificate change it can take a few minutes to reach all of GitHub's servers, and requests may fail intermittently during that time.

## Checking the live site

```
gh api repos/gosuhiman/blockwars/pages --jq '{cname, https_enforced, protected_domain_state, cert: .https_certificate.state}'
curl -s https://jurek.win/src/main.js | cmp - src/main.js
```

The first command should report `jurek.win`, `true`, `verified` and `approved`. The second prints nothing when the published entry file matches the local one. Repeat it for another file under `src/` if you want to check a specific change.
