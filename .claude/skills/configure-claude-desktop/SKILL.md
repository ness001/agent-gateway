---
name: configure-claude-desktop
description: Configure Claude Desktop (3P / Third-Party Inference mode) to use Agent Gateway so all gateway models appear in the model picker. Use when asked to connect, configure, or troubleshoot Claude Desktop against Agent Gateway.
---

# Configure Claude Desktop for Agent Gateway

Connects Claude Desktop to a running Agent Gateway instance (`http://127.0.0.1:24444` by default) and ensures every gateway model appears in Claude Desktop's model picker.

## 1. Read the gateway settings

Inspect the user's existing gateway configuration:

- Claude Code settings: `~/.claude/settings.json` (`env.ANTHROPIC_BASE_URL`, `env.ANTHROPIC_AUTH_TOKEN`, `env.ANTHROPIC_API_KEY`)
- Shell/user environment variables: `ANTHROPIC_BASE_URL`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`
- Defaults when not set:
  - Base URL: `http://127.0.0.1:24444`
  - Auth scheme: `bearer` if `ANTHROPIC_AUTH_TOKEN` is used (default for Agent Gateway), `x-api-key` if `ANTHROPIC_API_KEY` is used
  - API key / token: `local-gateway-client` when the gateway has no API key configured

Never print the full raw API key in user-facing output; mask everything except the last 4 characters (`***XXXX`).

## 2. Verify live gateway `/v1/models` discovery

Test the exact request Claude Desktop makes (including the `anthropic-version` header):

```bash
curl -s -H "Authorization: Bearer <token>" -H "anthropic-version: 2023-06-01" "<baseUrl>/v1/models"
```

Confirm:
- HTTP 200 with a JSON `{ "data": [...] }` array.
- Entries include `"anthropic_family_tier"` (e.g. `"sonnet"`, `"opus"`, `"haiku"`, `"fable"`) and non-Anthropic model IDs are encoded as `claude-gw-<hex>` while keeping their real `display_name`. Claude Desktop applies a second provider-level ID filter (`Bp("gateway", id)`) in both the picker and session validation that drops IDs matching non-Anthropic vendor names (`gpt`, `gemini`, `grok`, `codex`, etc.); `claude-gw-<hex>` passes that check and decodes back to the real gateway model on inference requests.
- If `anthropic_family_tier` or `claude-gw-` IDs are missing, the running Agent Gateway extension needs the updated build and **Developer: Reload Window** in VS Code.

## 3. Inspect Claude Desktop's current 3P state

Check the OS-specific paths before changing anything:

- **Windows (MSIX):**
  - 3P data dir: `%LOCALAPPDATA%\Claude-3p\` (`claude_desktop_config.json`, `logs\main.log`, `configLibrary\`)
  - Managed policy registry key: `HKCU\SOFTWARE\Policies\Claude` and `HKLM\SOFTWARE\Policies\Claude`
- **macOS:**
  - App support dir: `~/Library/Application Support/Claude/` and `~/Library/Application Support/Claude-3p/`
  - Managed preferences: `/Library/Managed Preferences/com.anthropic.claudefordesktop.plist`

Check `logs/main.log` for `[custom-3p]` lines:
- `Model discovery: skipped (inferenceModels obviates discovery)` means `inferenceModels` is pinned and must be removed for dynamic `/v1/models` discovery to run.
- `ConfigHealth recomputed` shows whether the gateway connection is `healthy`, `unreachable`, `auth_failed`, or `config_model_rejected`.

## 4. Configure Claude Desktop safely

Do **not** hand-write encrypted API keys into `configLibrary/<uuid>.json` — Claude Desktop encrypts saved keys via Electron `safeStorage` (Windows DPAPI / macOS Keychain).

### Case A: Managed policy key is active (Windows `HKCU\SOFTWARE\Policies\Claude`)

1. Back up the existing key before any change:
   ```powershell
   reg.exe export "HKCU\SOFTWARE\Policies\Claude" "$env:LOCALAPPDATA\Claude-3p\backups\HKCU-Policies-Claude-$(Get-Date -Format yyyyMMdd-HHmmss).reg" /y
   ```
2. `HKCU\SOFTWARE\Policies\Claude` is normally owned by `BUILTIN\Administrators` (`ReadKey`-only for standard users). If writing fails with `Access is denied`, give the user the exact **Administrator PowerShell** commands to run:
   ```powershell
   $path = "HKCU:\SOFTWARE\Policies\Claude"
   New-Item -Path $path -Force | Out-Null
   Set-ItemProperty -Path $path -Name "inferenceProvider" -Value "gateway"
   Set-ItemProperty -Path $path -Name "inferenceGatewayBaseUrl" -Value "<baseUrl>"
   Set-ItemProperty -Path $path -Name "inferenceGatewayAuthScheme" -Value "<bearer|x-api-key>"
   Set-ItemProperty -Path $path -Name "inferenceGatewayApiKey" -Value "<token>"
   Remove-ItemProperty -Path $path -Name "inferenceModels" -ErrorAction SilentlyContinue
   ```
   Omitting `inferenceModels` lets Claude Desktop discover all models live from `<baseUrl>/v1/models`.

### Case B: UI configuration (**Developer -> Configure Third-Party Inference...**)

When no managed policy overrides local setup, give the user these exact values to enter in **Developer -> Configure Third-Party Inference...**:

- **Provider:** Gateway
- **Gateway base URL:** `<baseUrl>` (e.g. `http://127.0.0.1:24444`)
- **Credential kind:** Static (API key)
- **Gateway auth scheme:** `bearer` (or `x-api-key`)
- **Gateway API key:** value from `~/.claude/settings.json` (masked in summary)
- **Model list:** leave empty so Claude Desktop discovers all models from `/v1/models`

Note whether the user needs to sign out of `claude.ai` first: if `claude_desktop_config.json` already has `"deploymentMode": "3p"`, no sign-out is needed.

## 5. Verify after restart

Ask the user to quit and reopen Claude Desktop, then check `logs/main.log` for:
- `[custom-3p] 3P mode active { provider: 'gateway' }`
- `[custom-3p] inference apiHost=<baseUrl>/`
- `[custom-3p] ConfigHealth recomputed { state: 'healthy', provider: 'gateway' }`
- No `Model discovery: skipped` or `returned 0 usable models` warnings.
