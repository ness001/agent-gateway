<div align="center">

<img src="images/icon.png" alt="Agent Gateway" width="112" height="112">

# Agent Gateway

### Your Copilot models. Your favorite coding agents.

Bring the models available in GitHub Copilot to **Claude Code, Codex, Gemini CLI** and more—through one gateway inside VS Code.

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-Install-007ACC)](https://marketplace.visualstudio.com/items?itemName=ness001.agent-gateway)
[![CI](https://github.com/ness001/agent-gateway/actions/workflows/ci.yml/badge.svg)](https://github.com/ness001/agent-gateway/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)

**[Website](https://otter.ness001.top/agent-gateway/)** · **[Install for VS Code](https://marketplace.visualstudio.com/items?itemName=ness001.agent-gateway)** · **[Get started](#getting-started)** · **[Supported agents](#supported-agents)** · **[Reference](docs/reference.md)**

</div>

---

## Keep your agent. Choose your model.

Use the workflow you like without being tied to its default model provider.
Agent Gateway connects your coding agents to the models available in your
Copilot account. It handles API translation, agent configuration, model routing
and optional web search.

**Claude Code · Codex · Gemini CLI · Antigravity CLI · Oh My Pi · Pi · Hermes · OpenClaw · Kilo Code · Cline · DeepSeek Harness · Cursor**

Setup varies by agent; see [supported agents](#supported-agents) for automatic
configuration, manual steps and live-testing limitations.

### One gateway, more possibilities

|                                | What you get                                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **🔌 Keep your tools**         | Your agent's shell commands, file edits and MCP tools stay with your agent.                                                 |
| **⚡ Set up from VS Code**     | Choose agents and a model, review the settings changes, then confirm. Backups and undo are built in.                        |
| **🔀 Speak the right API**     | Anthropic Messages, OpenAI Responses and Chat Completions, and Gemini APIs—including streaming and tool-call translation.   |
| **🌍 Connect your machines**   | Share an OpenAI-compatible URL through a dev tunnel or add a remote API. Choose a local or remote model as a fallback.      |
| **🔎 Search and read the web** | Enable web search and URL fetch through Exa, Firecrawl, Tavily, Jina AI, You.com, Brave Search or Kagi. Several engines offer anonymous access. |
| **🔍 See what's happening**    | Inspect models, remotes and recent errors in **Status**. Follow request IDs without logging prompts or keys.                |

> **Runs inside VS Code.** No separate gateway server to deploy. You need
> GitHub Copilot Chat, signed in, and permission to access its language models.
> Available models and usage limits depend on your account. The gateway runs
> while VS Code is open; it does not bypass provider quotas.

## Getting started

1. [Install Agent Gateway](https://marketplace.visualstudio.com/items?itemName=ness001.agent-gateway).
   You need VS Code with GitHub Copilot Chat, signed in.
2. When VS Code asks whether Agent Gateway may use the Copilot language
   models, choose **Allow**. Without this, no models are served.
3. Click **Gateway** in the status bar (or run **Agent Gateway: Status**) and
   check that it says **Ready**.
4. Run **Agent Gateway: Configure Coding Agents**, pick your agents and a
   default model, review the changes and confirm.
5. For Antigravity CLI, select the launch button on its row in
   **Configure Coding Agents**. It asks
   before sending one verification request, then opens an interactive `agy`
   session with temporary key and model settings.

The selected model becomes the startup default where an agent supports it.
Project, session, or command-line settings can override a global default. Follow
any remaining setup or restart instructions shown for your agents.
The default local endpoint is `http://127.0.0.1:24444`. Open **Status** >
**API URLs** to copy endpoints using your configured port, including token-count URLs.

Need a different setup? [Connect an agent manually](docs/reference.md#manual-client-setup),
[share models between machines](#share-models-between-machines), or
[enable web search](#web-search-and-url-fetch).

To turn the gateway off without uninstalling, set `agentGateway.enabled` to `false`.

### Find the commands

Open the Command Palette (**⇧⌘P** on macOS, **Ctrl+Shift+P** on Windows/Linux)
and type **Agent Gateway**.

![Earlier Agent Gateway command labels in the VS Code Command Palette](images/command-palette.png)

## Explore

[Supported agents](#supported-agents) · [Model routing](#model-mappings-and-fallback) · [Commands](#commands) · [Remote models](#share-models-between-machines) · [Web search](#web-search-and-url-fetch) · [Settings](#settings) · [Troubleshooting](#troubleshooting) · [Privacy](#privacy-and-security)

## Supported agents

| Agent                    | How it is configured                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code              | Configures the gateway and automatic model discovery.                                                                                                                                                           |
| Codex                    | Adds an `agent-gateway` provider with automatic model discovery and makes it the default. On macOS, enables Codex's native system proxy resolver to honor proxy exceptions.                                     |
| Gemini CLI               | Configures the endpoint, key, model and authentication. Restart the CLI; shell or project overrides may take precedence. Not yet verified live.                                                                 |
| Antigravity CLI (`agy`)  | The launch button on its **Configure Coding Agents** row asks for a model, verifies one request, then launches with session-only settings and environment. Saved CLI settings and shell profiles are unchanged. |
| Oh My Pi (omp)           | Adds the gateway with automatic model discovery and sets the global `modelRoles.default`; project and session roles may override it.                                                                            |
| Pi                       | Adds the gateway with its model list and sets global `defaultProvider` and `defaultModel`; reconfigure after models change.                                                                                     |
| Hermes Agent             | Adds an `agent-gateway` provider and selects it and the chosen model as global defaults.                                                                                                                        |
| OpenClaw                 | Adds the gateway with its model list. Checked against OpenClaw's documentation, not yet tested with a live install.                                                                                             |
| Kilo Code                | Adds the gateway with its model list and sets `model` to `agent-gateway/<model>` for new sessions.                                                                                                              |
| Cline (CLI)              | Adds an OpenAI Compatible provider and makes it active; switch models with `cline -m <model>`. The Cline VS Code extension is set up by hand.                                                                   |
| DeepSeek Harness (`dsh`) | Adds the gateway with its model list and makes your chosen model the default; removing it restores the previous default.                                                                                        |
| Cursor                   | Manual setup only; see [Cursor manual setup](#cursor-manual-setup).                                                                                                                                             |
| Claude Desktop           | Manual setup only; see [Claude Desktop setup](#claude-desktop-setup).                                                                                                                                           |
| Any other agent          | Use the OpenAI, Anthropic or Gemini base URL; see [manual setup](docs/reference.md#manual-client-setup).                                                                                                        |

Each changed file is backed up next to itself as
`<file>.agent-gateway-<timestamp>.bak`. **Configure Coding Agents** >
**Remove gateway** reverts only what the gateway added.

### Model roles

After you pick the main model, **Configure Coding Agents** asks whether to set
model roles. Choose **Also set model roles** to assign models to each agent's
built-in roles. For each role, keep the current value, remove it or pick a new
one, then review the diffs and apply. **Remove gateway** restores the previous
values.

| Agent       | Setting                          | Options                                                                                         |
| ----------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Oh My Pi    | `modelRoles.smol`                | Gateway model for fast utility and subagent work.                                               |
|             | `modelRoles.slow`                | Gateway model for deep reasoning and review.                                                    |
|             | `modelRoles.plan`                | Gateway model for Plan mode.                                                                    |
|             | `modelRoles.commit`              | Gateway model for commit messages.                                                              |
| Pi          | `defaultThinkingLevel`           | `off`, `minimal`, `low`, `medium`, `high`, `xhigh` or `max`.                                    |
| Claude Code | `ANTHROPIC_DEFAULT_OPUS_MODEL`   | Gateway model for the `opus` alias and `opusplan` in Plan Mode.                                 |
|             | `ANTHROPIC_DEFAULT_SONNET_MODEL` | Gateway model for the `sonnet` alias and `opusplan` outside Plan Mode.                          |
|             | `ANTHROPIC_DEFAULT_HAIKU_MODEL`  | Gateway model for the `haiku` alias and background tasks.                                       |
|             | `CLAUDE_CODE_SUBAGENT_MODEL`     | Default gateway model for subagents; agent definitions and explicit spawn choices can override. |
| Codex       | `model_reasoning_effort`         | `minimal`, `low`, `medium`, `high` or `xhigh`.                                                  |
|             | `review_model`                   | Gateway model used by Codex `/review`.                                                          |

Project settings, environment variables and command-line options can override
these global values.

### Cursor manual setup

Follow [Cursor's BYOK documentation](https://cursor.com/help/models-and-usage/api-keys)
for current settings and features. Where available, configure the OpenAI-compatible
base URL to a publicly reachable Agent Gateway `/v1` URL, then add and select the
gateway model IDs. Configure Coding Agents does not edit or verify Cursor settings.

- BYOK requests, prompts and API keys pass through Cursor's servers.
- Cursor's Zero Data Retention policy does not apply to BYOK requests.
- BYOK currently applies to supported Chat requests. Tab completion and other
  features continue to use Cursor's services; check Cursor's documentation for
  current feature coverage.

### Claude Desktop setup

Claude Desktop can use the gateway as its model source in third-party
inference mode. **Configure Coding Agents** does not change Claude Desktop,
so set it up once by hand (**Agent Setup** > **Set Up Claude Desktop** or
**Status** opens this guide):

1. In Claude Desktop, open **Developer** > **Configure Third-Party Inference…**.
2. Choose **Gateway** and enter your gateway URL (`http://127.0.0.1:24444` by
   default; use your port if you changed it).
3. Choose a static API key with the **bearer** scheme and enter your gateway
   API key. If you have not set one, enter any non-empty value.
4. Leave the model list empty so Claude Desktop discovers every gateway
   model, then restart Claude Desktop.

All gateway models appear in the model picker with their real names,
including GPT, Gemini and Grok models. Models with a large context window
offer the 1M-context option. If your organization sets a model list in
Claude Desktop policy, Claude Desktop shows only that list; ask your admin to
remove it. Technical details are in the
[reference](docs/reference.md#anthropic-discovery-claude-desktop-3p).

## Commands

Top-level Command Palette entries under **Agent Gateway** open the sidebar, status menu, gateway restart, or the three task groups (**Agent Setup**, **Connections**, **Diagnostics**). Every individual action below is available from the sidebar, **Status**, and its Command Palette group menu.

| Command                      | Where to find it | What it does                                                                    |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------- |
| Open Sidebar                 | Command Palette  | Focuses the Agent Gateway sidebar view.                                         |
| Status                       | Command Palette  | Shows state, models, remotes, errors and copyable API URLs, with quick actions. |
| Restart Gateway              | Command Palette  | Restarts the local gateway.                                                     |
| Configure Coding Agents      | Agent Setup      | Sets up, updates or removes the gateway in your agents.                         |
| Set Up Claude Desktop        | Agent Setup      | Opens the Claude Desktop setup guide.                                           |
| Set Fallback Model           | Agent Setup      | Selects an optional local or remote fallback model.                             |
| Set Web Search Engine        | Agent Setup      | Chooses the web search engine and its API key.                                  |
| Manage Remote APIs           | Connections      | Adds, tests or removes OpenAI-compatible upstream APIs.                         |
| Share Gateway via Dev Tunnel | Connections      | Shares your gateway with another machine and manages the gateway API key.       |
| Change Port                  | Connections      | Moves the gateway to another port and offers to update your agents.             |
| File a Bug                   | Diagnostics      | Opens a GitHub bug report pre-filled with version and status details.           |

## Share models between machines

On the machine with Copilot, run **Share Gateway via Dev Tunnel**. It installs
and signs in to the `devtunnel` CLI if needed, offers to create a gateway API
key, and starts a tunnel whose URL stays the same across runs. Hosting runs in
an extension-managed background process, not an integrated terminal. **Copy
URL** gives you an OpenAI-compatible base URL ending in `/v1`. Use it in an
OpenAI client or paste it into another Agent Gateway. **Copy client setup**
adds setup instructions without including the key.

The gateway checks the public connection automatically. **Status** shows
**Connecting**, then **Connected** with the discovered model count, or the
connection-check failure. You can start, manage or stop sharing from **Status**.

Run **Share Gateway via Dev Tunnel** again and choose **Stop sharing** to stop
hosting. Hosting also stops when the extension shuts down. Installation and
sign-in may still open a terminal for interactive steps. If `devtunnel` is
installed outside PATH or WinGet Links, set `agentGateway.devTunnel.cliPath` to
the full executable path in VS Code settings.

To use the shared URL as an upstream in another Agent Gateway, run **Manage
Remote APIs** > **Add remote API**, paste the URL and enter the key. Its models
appear as `<name>--<model>`. The same menu also accepts other compatible remote
APIs; they must provide `/v1/models` for model discovery.

> Anyone with the tunnel URL and key can use your Copilot models. Always set a
> gateway API key before sharing.

## Web search and URL fetch

Web search is off until you turn it on. Run **Set Web Search Engine**, pick an
engine, and enter its API key, or leave the key empty to use the engine's
free anonymous endpoint where there is one.

| Engine       | Without a key                   |
| ------------ | ------------------------------- |
| Exa          | Search and fetch (rate-limited) |
| Firecrawl    | Search and fetch (rate-limited) |
| Jina AI      | Fetch only                      |
| Tavily       | Needs a key                     |
| You.com      | Needs a key                     |
| Brave Search | Needs a key (search only)       |
| Kagi         | Needs a key                     |

Keys are stored in VS Code secret storage, never in `settings.json`. For Codex,
the command also offers to turn on its live search (`web_search = "live"`).
Search queries, results and page text are never logged.

## Settings

| Setting                                        | Default             | Description                                                          |
| ---------------------------------------------- | ------------------- | -------------------------------------------------------------------- |
| `agentGateway.enabled`                         | `true`              | Run the gateway.                                                     |
| `agentGateway.port`                            | `24444`             | Local port. Use **Change Port** to change it safely.                 |
| `agentGateway.logLevel`                        | `info`              | `error`, `warning`, `info` or `debug`.                               |
| `agentGateway.devTunnel.cliPath`               | `""`                | Full path to the `devtunnel` executable (empty searches PATH/WinGet).|
| `agentGateway.remoteUpstreams`                 | `[]`                | OpenAI-compatible upstream APIs (managed by **Manage Remote APIs**). |
| `agentGateway.webSearch.provider`              | `none`              | Web search engine (managed by **Set Web Search Engine**).            |
| `agentGateway.webSearch.maxSearchesPerRequest` | `5`                 | Most searches per request (1-20).                                    |
| `agentGateway.webSearch.model`                 | `""`                | Model for Gemini CLI search requests when its model is unknown.      |
| `agentGateway.modelMappings`                   | Two empty mappings¹ | Map requested names to local or remote models in VS Code settings.   |
| `agentGateway.fallbackModel`                   | `""`                | Model for unknown model names (managed by **Set Fallback Model**).   |

¹ The default mapping keys are `claude-haiku-5.5` and `claude-sonnet-5`, both
empty. They do not force a replacement model.

## Model mappings and fallback

**Model selection** chooses the model your agent requests. **Model mappings**
route a requested name to another model through `agentGateway.modelMappings`.

Choose your main model in **Configure Coding Agents**. To map a specific
requested model name, edit `agentGateway.modelMappings` in VS Code settings.
To handle unknown names, run **Set Fallback Model** and select a local or remote
model, or **No fallback** to disable it. No fallback is selected automatically.

Existing-model errors do not trigger fallback. Gemini unknown names use model mappings,
not the general fallback rule. See [model routing details](docs/reference.md#unknown-models-and-aliases).

## Server tools

Your agent's own tools (commands, file edits, MCP servers) run on your
machine and work unchanged.

Some tools normally run on the model provider's servers. Copilot models in VS
Code have no such servers, so the gateway runs what it can itself:

| Server tool                                                                                             | Through the gateway                                                                                       |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Web search (Anthropic `web_search`, OpenAI `web_search`, Gemini `googleSearch`)                         | Run by the gateway through the engine you pick in **Set Web Search Engine**. Off until you pick one.      |
| Gemini URL context (`urlContext`, Gemini CLI's `web_fetch`)                                             | Run by the gateway, unless the same request also has the agent's own tools.                               |
| Anthropic `web_fetch`                                                                                   | Run by the gateway with the same engine. Only pages whose URL is already in the conversation are fetched. |
| Code execution (Anthropic `code_execution`, OpenAI code interpreter, Gemini `codeExecution`)            | Not supported. Left out (Anthropic: the request fails).                                                   |
| OpenAI `file_search`, image generation, remote `mcp`, hosted `tool_search`; Gemini Maps and File Search | Not supported. Left out.                                                                                  |
| Other Anthropic server tools (MCP connector, tool search, advisor)                                      | Not supported. The request fails.                                                                         |

A tool that is left out is never shown to the model, and the **Agent Gateway**
output panel notes it. Support depends on the tool requested, not just the agent.

## Troubleshooting

- **Status shows Waiting for Copilot:** make sure Copilot Chat is signed in and
  that you allowed Agent Gateway to use the language models.
- **Port in use:** another program has port 24444. The gateway keeps retrying;
  use **Change Port** to pick another one.
- **A request failed:** every response has a `request-id` (and
  `x-request-id`) header. Find that
  ID in **Status** > **Open error log** or in the **Agent Gateway** output
  panel. Set `agentGateway.logLevel` to `debug` for more detail.
- **An agent stopped working after changing the port:** run **Configure Coding
  Agents** again.
- **Still stuck:** choose **File a Bug** in **Diagnostics** or **Status** to
  open a GitHub issue pre-filled with version and status details.

### Known issues

- **Codex browser tools need separate authentication:** model requests can work
  through the gateway while browser tools require a Codex sign-in. The gateway
  does not provide that token. See [Codex authentication](https://developers.openai.com/codex/auth).
- **Antigravity CLI fails with "invalid stream chunk: : ping":** during a long
  pause the gateway sends a standard keep-alive line on the stream, and
  Antigravity CLI 1.4.3 does not accept it. Other agents are not affected.
  Retry the request.
- **Claude Code auto-mode eligibility notice:** run **Configure Coding Agents**
  again to apply the gateway-compatible setting. Checks may use Copilot quota
  rather than the no-charge classifier path.

## Privacy and security

- The gateway listens on your computer only (loopback). Nothing is reachable
  from other machines unless you share it through a dev tunnel.
- Prompts, request bodies, tool arguments, search queries and API keys are
  never logged.
- Gateway and search-service keys are managed in VS Code secret storage.
  Configuring an agent may also write the gateway key into its settings or
  environment file. Treat these files and their backups as sensitive.

## More information

- [Reference](docs/reference.md): API endpoints, manual client setup, how web
  search and model fallback work, logs.
- [Contributing](CONTRIBUTING.md): building, testing and the project's design.
- [Changelog](CHANGELOG.md).

## Star history

[![GitHub star history for Agent Gateway](https://api.star-history.com/svg?repos=ness001/agent-gateway&type=Date)](https://www.star-history.com/#ness001/agent-gateway&Date)

## License

[MIT](LICENSE)
