# Upstream Pin

- **Upstream**: https://github.com/CaviraOSS/OpenMemory
- **Pinned SHA**: `9d1f44a24ab2969ed87f8f88746729ffff0a539c`
- **Pinned tag**: `v1.3.0`
- **Pinned at**: 2026-04-18
- **License**: Apache 2.0

## Why pinned

Upstream README declares: *"This project is currently being fully rewritten. Expect breaking changes."* Pinning protects StudioVault customization from upstream churn. Sync deliberately, not automatically.

## Sync procedure

```bash
git remote -v                                  # verify upstream
git fetch upstream
git log --oneline main..upstream/main          # see what's new
# review carefully, then:
git checkout main
git merge upstream/main                        # or rebase; conflicts expected during rewrite
# update the pinned SHA above
```

## Isolation rule

All StudioVault-specific code lives under `studiovault/`. **Do not modify upstream files directly.** Extend via adapters registered from `studiovault/adapters/`. Keeps sync painless.

## Fork location

- Origin: https://github.com/apptb/studiovault-memory (private/public — user's call)
- Local: `/Users/brain/Projects/StudioVault/tools/studiovault-memory`
