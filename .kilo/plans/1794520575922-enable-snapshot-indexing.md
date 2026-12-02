# Enable Snapshot and Indexing in Project Config

## Goal
Enable Kilo's snapshot and implementation indexing features in the project-local `.kilo/kilo.jsonc`.

## Current State
- Project config: `"snapshot": false`, no `indexing` section
- Global config: Has `indexing.enabled: true` with kilo provider and mistral embed model

## Changes Required
Update `E:\sentir\gogaji\GOGAJI\.kilo\kilo.jsonc`:

1. Change `"snapshot": false` → `"snapshot": true`
2. Add `indexing` block matching global config:
   ```json
   "indexing": {
     "enabled": true,
     "provider": "kilo",
     "model": "mistralai/mistral-embed-2312"
   }
   ```

## Validation
- Run `kilo config` to verify settings are loaded
- Restart Kilo to pick up new config