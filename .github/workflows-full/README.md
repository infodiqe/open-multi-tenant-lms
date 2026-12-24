# Full CI pipeline (opt-in)

These workflows are the complete quality pipeline for this repository. They are kept
here, outside `.github/workflows/`, so they do **not** run on the upstream repository.
The [`checks`](../workflows/checks.yml) workflow (lint, typecheck, unit tests,
build, the generated database types, the API integration tests on Postgres + Redis, the
sanitization scan, Terraform fmt and validate), [`security`](../workflows/security.yml)
(gitleaks, CodeQL, pnpm audit) and [`docker`](../workflows/docker.yml) (image builds) run
there. `security.yml` and `docker.yml` were moved out of this folder for the launch
roadmap (ticket P0-04).

| Workflow | What it runs |
| --- | --- |
| [`ci.yml`](ci.yml) | Lint, typecheck, unit tests, build and the sanitization scan, then the API integration tests on Postgres 16 and Redis 7 service containers (migrated and seeded first) |
| [`terraform.yml`](terraform.yml) | `terraform fmt` and `validate` for every environment, tflint, checkov |
| [`e2e.yml`](e2e.yml) | The full stack on the local AWS emulator with every provider stubbed (`make up`, `make demo`): health smoke calls across the three tiers, then the browser tests (`pnpm e2e`, when `e2e/tests` exists) |

To enable them in your fork, move them into `.github/workflows/` (ci.yml overlaps with
checks.yml; keep one of the two):

```bash
git mv .github/workflows-full/*.yml .github/workflows/   # the remaining ones
```

Every gate is also runnable locally:
`make lint typecheck test test-integration e2e tf-validate tf-lint tf-security sanitize`.
