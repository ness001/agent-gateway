# Changelog

## [0.24.3](https://github.com/ness001/agent-gateway/compare/v0.24.2...v0.24.3) (2026-12-29)


### Bug Fixes

* support tool_reference, search_result, and multimodal tool results ([#91](https://github.com/ness001/agent-gateway/issues/91)) ([7cf33af](https://github.com/ness001/agent-gateway/commit/7cf33af7a272822efbb9b0074d0d075874028e36))

## [0.24.2](https://github.com/ness001/agent-gateway/compare/v0.24.1...v0.24.2) (2026-12-22)


### Bug Fixes

* remove post-configuration markdown preview for coding agents ([#89](https://github.com/ness001/agent-gateway/issues/89)) ([ea5df0a](https://github.com/ness001/agent-gateway/commit/ea5df0a2f7b0658e0f9abbcf32f97b654685ef7f))

## [0.24.1](https://github.com/ness001/agent-gateway/compare/v0.24.0...v0.24.1) (2026-12-19)


### Bug Fixes

* add pure-Node test runner, remove TreeDataProvider scaffolding, enforce bundle budget, and make timers deterministic (round 4) ([d1b2a2f](https://github.com/ness001/agent-gateway/commit/d1b2a2fc795e39f0181bc4025a3a981c7940640d))
* cycle-safe test:node discovery, real --bail, statusItems ordering, and F-09/F-13 tests (round 6) ([c6d7208](https://github.com/ness001/agent-gateway/commit/c6d7208954f163740d5c91b18e25b35f51f9333c))
* enforce bundle-budget exit in run-tests.ps1, remove lifecycle sleep, and document test:node (round 5) ([cae82da](https://github.com/ness001/agent-gateway/commit/cae82da23886ffdcfce2752d0ca32c8a01caf465))
* forward explicit Claude prompt_cache_key on translated Chat Completions route ([a56cf9b](https://github.com/ness001/agent-gateway/commit/a56cf9bbb2d6a36818a1b55edae866ec188bc540))
* harden gemini RequestScope disposal and unify logLevel config target (round 3) ([1ea95ac](https://github.com/ness001/agent-gateway/commit/1ea95acc650813932f8f2a972d422f7f11fa8cd8))
* honor workspaceFolderValue in configWriteTarget (round 7) ([7af1fbe](https://github.com/ness001/agent-gateway/commit/7af1fbeaac1da679ddc8844f932974b3fcd98443))
* read remoteUpstreams from the matching ConfigurationTarget scope (round 8) ([0bde22a](https://github.com/ness001/agent-gateway/commit/0bde22a34c13f6585c1afb0331d3d715441b2f67))
* resolve high-severity audit findings ([70ffb1f](https://github.com/ness001/agent-gateway/commit/70ffb1ff5359380dbde642d5f9a6d1e3dc154c9a))
* resolve medium and low audit findings (round 2) ([c0f9b40](https://github.com/ness001/agent-gateway/commit/c0f9b40945f1f5a1f80d7ae6f50c580e27e3ba3a))

## [0.24.0](https://github.com/ness001/agent-gateway/compare/v0.23.2...v0.24.0) (2026-12-16)


### Features

* add Claude Desktop setup and bug report rows ([#86](https://github.com/ness001/agent-gateway/issues/86)) ([55e9e84](https://github.com/ness001/agent-gateway/commit/55e9e84587b739552f38c768ab646d814229589e))

## [0.23.2](https://github.com/ness001/agent-gateway/compare/v0.23.1...v0.23.2) (2026-12-16)


### Bug Fixes

* advertise model input modalities ([#78](https://github.com/ness001/agent-gateway/issues/78)) ([880dbdb](https://github.com/ness001/agent-gateway/commit/880dbdb5d7b1dc7bfd8186d3a6055b97685719e1))

## [0.23.1](https://github.com/ness001/agent-gateway/compare/v0.23.0...v0.23.1) (2026-12-13)


### Bug Fixes

* preserve prompt caching across gateway routes ([#83](https://github.com/ness001/agent-gateway/issues/83)) ([f6ea8e6](https://github.com/ness001/agent-gateway/commit/f6ea8e6820aaeb866301c6473038072d908ba62a))

## [0.23.0](https://github.com/ness001/agent-gateway/compare/v0.22.2...v0.23.0) (2026-12-11)


### Features

* list every gateway model in Claude Desktop ([#79](https://github.com/ness001/agent-gateway/issues/79)) ([a7c07de](https://github.com/ness001/agent-gateway/commit/a7c07de4ae2827e3fefb5c685dd92d3f8d98cfb8))

## [0.22.2](https://github.com/ness001/agent-gateway/compare/v0.22.1...v0.22.2) (2026-12-05)


### Bug Fixes

* **test:** add braces flagged by the curly lint rule ([#76](https://github.com/ness001/agent-gateway/issues/76)) ([6dc1f03](https://github.com/ness001/agent-gateway/commit/6dc1f03c69b072a3befd172c50a2cfd8e5880b92))

## [0.22.1](https://github.com/ness001/agent-gateway/compare/v0.22.0...v0.22.1) (2026-12-05)


### Bug Fixes

* **ci:** rerun failed CI jobs once before merging a release PR ([#73](https://github.com/ness001/agent-gateway/issues/73)) ([702fd4f](https://github.com/ness001/agent-gateway/commit/702fd4f81fca0d6aa79a8bff5194871aa98f3222))

## [0.22.0](https://github.com/ness001/agent-gateway/compare/agent-gateway-v0.20.1...agent-gateway-v0.22.0) (2026-12-05)


### Features

* add Copilot-focused landing page with GitHub Pages deployment ([#31](https://github.com/ness001/agent-gateway/issues/31)) ([07d9b41](https://github.com/ness001/agent-gateway/commit/07d9b411cbe9099999ce40182e3214f2e171ecb1))
* add Copilot-focused landing page with GitHub Pages deployment ([#31](https://github.com/ness001/agent-gateway/issues/31)) ([f41bd66](https://github.com/ness001/agent-gateway/commit/f41bd66e8b2b96426791c28e212434ac883bfc0f))
* add persistent gateway status sidebar ([#53](https://github.com/ness001/agent-gateway/issues/53)) ([73ad2e8](https://github.com/ness001/agent-gateway/commit/73ad2e872275818fbf0a1deef361783435d3c7da))
* allow remote fallback models; release 0.1.3 ([#30](https://github.com/ness001/agent-gateway/issues/30)) ([6e4b327](https://github.com/ness001/agent-gateway/commit/6e4b3277efe415c6337bbffc41952c7135d26976))
* allow remote fallback models; release 0.1.3 ([#30](https://github.com/ness001/agent-gateway/issues/30)) ([bbea22c](https://github.com/ness001/agent-gateway/commit/bbea22cd89ba98e0a71e647569aaac90ebc934cd))
* change log level from gateway Status ([#18](https://github.com/ness001/agent-gateway/issues/18)) ([fa3a0f4](https://github.com/ness001/agent-gateway/commit/fa3a0f4d17f1044ed549b67eb2dc553a5b7aea2f))
* change log level from gateway Status ([#18](https://github.com/ness001/agent-gateway/issues/18)) ([23ac4cb](https://github.com/ness001/agent-gateway/commit/23ac4cbe71470e4079dcc44b884fceb4fbe36527))
* **clients:** configure coding agent defaults ([#47](https://github.com/ness001/agent-gateway/issues/47)) ([b2a27f0](https://github.com/ness001/agent-gateway/commit/b2a27f055579d025a773ce7ad7f676636a56869b))
* configure agent context windows from gateway metadata ([#14](https://github.com/ness001/agent-gateway/issues/14)) ([888db8c](https://github.com/ness001/agent-gateway/commit/888db8cb9d0c4c1cb5246da309810c8b4912ed3a))
* configure agent context windows from gateway metadata ([#14](https://github.com/ness001/agent-gateway/issues/14)) ([e68d494](https://github.com/ness001/agent-gateway/commit/e68d494034985cdc153c518665234fc768f1e5f0))
* improve Status sharing and model browsing; release 0.1.4 ([#33](https://github.com/ness001/agent-gateway/issues/33)) ([d4c5852](https://github.com/ness001/agent-gateway/commit/d4c58527d1bc7c3e8c72475b54b581f1345002b6))
* improve Status sharing and model browsing; release 0.1.4 ([#33](https://github.com/ness001/agent-gateway/issues/33)) ([0cf735b](https://github.com/ness001/agent-gateway/commit/0cf735b4031a471e41e904b4e995f677eef28d6f))
* initialize agent model aliases with reviewed AI suggestions ([#23](https://github.com/ness001/agent-gateway/issues/23)) ([7c5cf75](https://github.com/ness001/agent-gateway/commit/7c5cf75ace52004eb80825b287587c75571dc54b))
* initialize agent model aliases with reviewed AI suggestions ([#23](https://github.com/ness001/agent-gateway/issues/23)) ([413407a](https://github.com/ness001/agent-gateway/commit/413407a67149ea0d725c6317e01249b4dbf9d965))
* model roles, Antigravity session launch, Remote APIs terminology ([#68](https://github.com/ness001/agent-gateway/issues/68)) ([e0e18e4](https://github.com/ness001/agent-gateway/commit/e0e18e4600214746672884c83fb5cc600dc8faaf))
* simplify Status panel; release 0.1.7 ([#44](https://github.com/ness001/agent-gateway/issues/44)) ([b3839af](https://github.com/ness001/agent-gateway/commit/b3839af77271adcc1346d14baada6688409439cc))
* simplify Status panel; release 0.1.7 ([#44](https://github.com/ness001/agent-gateway/issues/44)) ([a027916](https://github.com/ness001/agent-gateway/commit/a027916fa38c2c0356f2497f3d3395b24458f663))
* support Brave Search and Kagi providers ([47eef95](https://github.com/ness001/agent-gateway/commit/47eef95cc0571fb538590df969ae69eba2eb6940))
* support Brave Search and Kagi providers ([6f3ba99](https://github.com/ness001/agent-gateway/commit/6f3ba99e105d46e71aa209e7e5b3d4dc282e24d9))


### Bug Fixes

* align gateway action labels across UI and website ([#51](https://github.com/ness001/agent-gateway/issues/51)) ([b9c7d78](https://github.com/ness001/agent-gateway/commit/b9c7d78ba8bb9e76e04bbccc10abec9874e8ead4))
* allow remote models as mapping targets ([2b97473](https://github.com/ness001/agent-gateway/commit/2b97473a506f4ea12784f14431ff29a49f331c3e))
* always override Claude output budget during configuration ([#15](https://github.com/ness001/agent-gateway/issues/15)) ([3246d64](https://github.com/ness001/agent-gateway/commit/3246d6437a16a76974fead5691261f0a7bc583c8))
* always override Claude output budget during configuration ([#15](https://github.com/ness001/agent-gateway/issues/15)) ([3854eb3](https://github.com/ness001/agent-gateway/commit/3854eb352778a87cbf4ee4db4fe4a513632e09e1))
* **anthropic:** forward prompt_cache_key to cacheKey in decodeMessagesRequest ([3a517bc](https://github.com/ness001/agent-gateway/commit/3a517bc577cea62638b85ea0db37c2e6ce9c4fe0))
* **anthropic:** forward prompt_cache_key to cacheKey in decodeMessagesRequest\n\nThe Anthropic decoder never read body.prompt_cache_key, so req.cacheKey\nwas always undefined on the /v1/messages path. buildModelOptions skips\nthe conversationId key when cacheKey is falsy, causing cache_key=no in\nevery settings log line for Claude Code sessions.\n\nApply the same typeof guard already used in openai/chat/decode.ts:458-460\nand openai/responses/decode.ts:938-940. ([2b4e0ad](https://github.com/ness001/agent-gateway/commit/2b4e0ad117f750792081d3da4c17ca60fc35d483))
* **ci:** automate version tagging after CI ([15d9403](https://github.com/ness001/agent-gateway/commit/15d94031f10084fdea944dabd542a4c0167fec72))
* **ci:** match release runs to version tags ([#50](https://github.com/ness001/agent-gateway/issues/50)) ([d34320a](https://github.com/ness001/agent-gateway/commit/d34320af4743eaae760e4a8245fc4aa54ec275ce))
* **ci:** recover missed release dispatches ([#49](https://github.com/ness001/agent-gateway/issues/49)) ([5d2c47f](https://github.com/ness001/agent-gateway/commit/5d2c47f8513f3c65a302624a4bb1a47e4b958e8c))
* **clients:** scope Claude configuration to the CLI ([b62b9e9](https://github.com/ness001/agent-gateway/commit/b62b9e99f54937c3f0488894a1ef5dfebd12f527))
* configure Claude Code with gateway model aliases ([#11](https://github.com/ness001/agent-gateway/issues/11)) ([bf10804](https://github.com/ness001/agent-gateway/commit/bf108040190db88e3ac2c259063387254f9cde12))
* configure Claude Code with gateway model aliases ([#11](https://github.com/ness001/agent-gateway/issues/11)) ([5cc32fe](https://github.com/ness001/agent-gateway/commit/5cc32fe770b14fa606fa34e48eaec92e77f9873c))
* default Claude Code output budget to 128000 ([#12](https://github.com/ness001/agent-gateway/issues/12)) ([6976180](https://github.com/ness001/agent-gateway/commit/6976180b0808fd686d93a6628af22285d099e3c4))
* default Claude Code output budget to 128000 ([#12](https://github.com/ness001/agent-gateway/issues/12)) ([8b3def4](https://github.com/ness001/agent-gateway/commit/8b3def4d8c8fc71fcdfd2915be8fcf6da78a9158))
* distinguish devtunnel detection failures ([#45](https://github.com/ness001/agent-gateway/issues/45)) ([1fbc11a](https://github.com/ness001/agent-gateway/commit/1fbc11aacb2309ef083dafda707b1e7d4e10752d))
* distinguish slow first output from actual request timeout ([#29](https://github.com/ness001/agent-gateway/issues/29)) ([8553cb7](https://github.com/ness001/agent-gateway/commit/8553cb7be6d3b1a15a0f8a5a782e08440037ea9d))
* distinguish slow first output from actual request timeout ([#29](https://github.com/ness001/agent-gateway/issues/29)) ([4fcf7d5](https://github.com/ness001/agent-gateway/commit/4fcf7d5bba51f0c87addd6bfd56a21a76fde5b57))
* enable Codex gateway model discovery; release 0.1.5 ([#36](https://github.com/ness001/agent-gateway/issues/36)) ([79a1bd5](https://github.com/ness001/agent-gateway/commit/79a1bd5f6769321373ec61868b01b5190e1e6418))
* enable Codex gateway model discovery; release 0.1.5 ([#36](https://github.com/ness001/agent-gateway/issues/36)) ([1485352](https://github.com/ness001/agent-gateway/commit/1485352de3ece840ba66442b3cab93a3a50f30a0))
* expose saved model mappings for manual tuning in fallback picker ([#25](https://github.com/ness001/agent-gateway/issues/25)) ([324c3ff](https://github.com/ness001/agent-gateway/commit/324c3ff9d065fcd4dc73c67b28bd5c4707a28426))
* expose saved model mappings for manual tuning in fallback picker ([#25](https://github.com/ness001/agent-gateway/issues/25)) ([8901128](https://github.com/ness001/agent-gateway/commit/89011283398b2e91f6981cd6f7ca921b7a1818ee))
* flatten top-level oneOf/allOf/anyOf in tool input schemas for Copilot ([#39](https://github.com/ness001/agent-gateway/issues/39)) ([df4aa48](https://github.com/ness001/agent-gateway/commit/df4aa488c4a85fb7356a2e52194b0621b0cffe02))
* flatten top-level oneOf/allOf/anyOf in tool input schemas for Copilot ([#39](https://github.com/ness001/agent-gateway/issues/39)) ([c748f00](https://github.com/ness001/agent-gateway/commit/c748f00d9397a9012d7b8749cb0546d9dad6fc78))
* flatten top-level schema composition before forwarding to remote gateways ([#40](https://github.com/ness001/agent-gateway/issues/40)) ([b5b040d](https://github.com/ness001/agent-gateway/commit/b5b040d38c2d6e82762ef4d54642b99c3d5dafe9))
* flatten top-level schema composition before forwarding to remote gateways ([#40](https://github.com/ness001/agent-gateway/issues/40)) ([d7f600a](https://github.com/ness001/agent-gateway/commit/d7f600ab5a28bb087454886224a7797a6a4421b6))
* **gateway:** allow browser CORS requests and advertise model aliases ([26dcd7e](https://github.com/ness001/agent-gateway/commit/26dcd7ea2a711b535111c4493cba21425ed3649b))
* include empty default agent mappings and allow unmatched suggestions ([#24](https://github.com/ness001/agent-gateway/issues/24)) ([d6dcd4e](https://github.com/ness001/agent-gateway/commit/d6dcd4e7d630132a0ae2409a99941cee42920321))
* include empty default agent mappings and allow unmatched suggestions ([#24](https://github.com/ness001/agent-gateway/issues/24)) ([9859d5b](https://github.com/ness001/agent-gateway/commit/9859d5bbe78e037f33ab70086642150aa776de65))
* log Codex automation heartbeats without call IDs at debug ([#37](https://github.com/ness001/agent-gateway/issues/37)) ([232a360](https://github.com/ness001/agent-gateway/commit/232a3606d1dc7e11ec98255677585c0f67b75da6))
* log Codex automation heartbeats without call IDs at debug ([#37](https://github.com/ness001/agent-gateway/issues/37)) ([2dfd814](https://github.com/ness001/agent-gateway/commit/2dfd81429c49d90dde7e2f5720c222646e52f78b))
* map context overflow to context_length_exceeded and exhausted credits to 429 ([#42](https://github.com/ness001/agent-gateway/issues/42)) ([5999912](https://github.com/ness001/agent-gateway/commit/599991210fe62295a09a2df23f796df63470430a))
* map context overflow to context_length_exceeded and exhausted credits to 429 ([#42](https://github.com/ness001/agent-gateway/issues/42)) ([b26a285](https://github.com/ness001/agent-gateway/commit/b26a285c40d69ccb7b685c65a5ed440294e6ba6a))
* normalize parallel Anthropic tool history without spurious repair warnings ([#26](https://github.com/ness001/agent-gateway/issues/26)) ([34a53d3](https://github.com/ness001/agent-gateway/commit/34a53d3d8c30eb0af09fb56fde39a28b9bb75c5c))
* normalize parallel Anthropic tool history without spurious repair warnings ([#26](https://github.com/ness001/agent-gateway/issues/26)) ([e592f03](https://github.com/ness001/agent-gateway/commit/e592f03fc2d8d1780a8da71e194eac7df470f17c))
* **perf:** add missing window stubs to startup fixture ([#57](https://github.com/ness001/agent-gateway/issues/57)) ([b25c384](https://github.com/ness001/agent-gateway/commit/b25c3841100625b4312ffe16a7fc675fa82ef365))
* **perf:** parse SSE text_delta only to count stream markers ([#56](https://github.com/ness001/agent-gateway/issues/56)) ([0df9942](https://github.com/ness001/agent-gateway/commit/0df9942f2e3fce0b157a16014a8e5d692a64fb8c))
* preserve resumed tool results without call IDs ([#20](https://github.com/ness001/agent-gateway/issues/20)) ([126911f](https://github.com/ness001/agent-gateway/commit/126911fa561cafc7e8abc1ee2685f5b4338e2039))
* preserve resumed tool results without call IDs ([#20](https://github.com/ness001/agent-gateway/issues/20)) ([fac8232](https://github.com/ness001/agent-gateway/commit/fac823236cf92519d4f51019c062f07b6b393ecf))
* recover pre-output missing tool-call rejections once ([#13](https://github.com/ness001/agent-gateway/issues/13)) ([ea0b16f](https://github.com/ness001/agent-gateway/commit/ea0b16f2a63f3bd96f93fe4cbbf6413eaad515ae))
* recover pre-output missing tool-call rejections once ([#13](https://github.com/ness001/agent-gateway/issues/13)) ([53654d2](https://github.com/ness001/agent-gateway/commit/53654d25332ab14a02e9966e404b0b1c800eb128))
* send advertised Copilot context budget on every model request ([#16](https://github.com/ness001/agent-gateway/issues/16)) ([34e0d8c](https://github.com/ness001/agent-gateway/commit/34e0d8ca704cad51d08cf6807fca813502ed81f7))
* send advertised Copilot context budget on every model request ([#16](https://github.com/ness001/agent-gateway/issues/16)) ([f1cf5c8](https://github.com/ness001/agent-gateway/commit/f1cf5c86e17dbb4bc96d0302c9b9cbcfa0a018e2))
* simplify fallback model picker ([7b68b0b](https://github.com/ness001/agent-gateway/commit/7b68b0b2e0215a5b75624b58d6937976a8b458d7))
* UI review findings and remove bundle size gate ([#69](https://github.com/ness001/agent-gateway/issues/69)) ([f38986e](https://github.com/ness001/agent-gateway/commit/f38986e57dd9ddc27fc24d17648998733c89a0c2))
* validate image DNS addresses at connection time ([#52](https://github.com/ness001/agent-gateway/issues/52)) ([e87c548](https://github.com/ness001/agent-gateway/commit/e87c548c09a02582f3c12daa66a6198a276355ef))

## 0.20.1

- Dev-tunnel sharing now copies an OpenAI-compatible base URL ending in `/v1`.
  **Add Remote Gateway** accepts either the server origin or the `/v1` URL.
- Discover remote models through `GET /v1/models` only. Agent Gateway peers
  exchange native protocol metadata for direct forwarding. The old discovery
  endpoint has been removed; update both gateways to retain native forwarding.
- Use Chat Completions upstreams with Anthropic Messages, OpenAI Responses,
  and Gemini clients through protocol translation.

## 0.20.0

- Scope Claude Code setup guidance to the CLI; Claude Desktop needs separate configuration.
- Forward Anthropic `prompt_cache_key` as the VS Code model conversation ID.
- Support browser cross-origin requests and include configured model aliases in discovery.

## 0.1.9

- Add a persistent Agent Gateway sidebar with compact status, agent setup,
  connections, and diagnostics groups in one scrolling view.
- Share gateway status across VS Code windows and take over when the hosting
  window closes instead of reporting a duplicate gateway as a port conflict.
- Group Command Palette actions and open error logs directly in the editor.
- Explain client configuration differences against shared defaults and offer
  redacted previews before selecting or applying updates.
- Keep shared model choices unchanged when configuration is cancelled or fails;
  avoid false differences from formatting and restoration records.
- Reject image downloads whose DNS addresses point to private networks,
  including redirect destinations.
- Use `warning` as the gateway log-level setting value.

## 0.1.8

- Distinguish a missing devtunnel CLI from timeouts, launch failures, and nonzero
  exits, with safe diagnostics instead of an incorrect "CLI not found" message.
- Allow a full path to the devtunnel CLI with `agentGateway.devTunnel.cliPath`,
  including paths with spaces, and use it for interactive login.

## 0.1.7

- Simplify the Status panel: hide recent errors (use Open error log) and
  move the API URLs into a separate API URLs picker.
- Report a prompt that exceeds the model's context window with the OpenAI
  `context_length_exceeded` code and a hint to compact or shorten it.
- Report exhausted Copilot credits as a 429 quota error instead of a 500
  internal error.

## 0.1.6

- Fix "input_schema does not support oneOf, allOf, or anyOf at the top level"
  errors from newer Codex tools. The gateway merges top-level schema variants
  into one object schema, including for requests forwarded to remote gateways
  that run an older version.
- Add Brave Search and Kagi as web search providers.
- Log Codex automation heartbeats without call IDs at debug level.

## 0.1.5

- Enable Codex gateway model discovery and, on macOS, its native system proxy
  resolver so local catalog requests honor system proxy exceptions. Restore
  previous managed feature settings when removing the gateway.

## 0.1.4

- Start and manage dev tunnel sharing directly from **Status**.
- Automatically check the public connection after starting a tunnel; show
  **Connecting**, **Connected** with the model count, or a clear failure reason.
- Click **Models** in **Status** to search discovered local and remote models
  and copy a model ID. The count includes both local and remote models.
- Add a product landing page linked from the README and repository homepage.

## 0.1.3

- Choose local or remote upstream models in **Set Fallback Model**. No model is
  selected automatically; **No fallback** disables fallback. Unknown model names
  use only the selected model. Existing model errors do not trigger fallback.
- Allow slow first output without treating it as an actual request timeout.
- Automatically configure Gemini CLI with a gateway endpoint, key and model,
  with backups and reversible settings changes.
- Identify forwarded requests with `[remote][upstream-name]` and show safe
  generation settings alongside local request logs.
- Host dev tunnels in an extension-managed background process instead of an
  integrated terminal; stop hosting through **Stop sharing**.
- Copy API URLs, including token-count endpoints, directly from **Status**.
- Rename the model mapping setting to `agentGateway.modelMappings`. Rename any
  existing `agentGateway.modelAliases` setting to keep your mappings.

## 0.1.2

- Add AI-assisted model mapping initialization and manual editing in **Set
  Fallback Model**, including empty Haiku/Sonnet defaults and review before save.
- Add **Status > Change log level**, applied without restarting the gateway.
- Configure Claude Code with gateway model aliases and a 128,000-token output
  budget; configure agent context windows from available model metadata.
- Pass Copilot's advertised input budget on every model request to avoid
  unintended history trimming at a smaller default context size.
- Recover pre-output missing-tool-call rejections once without re-running tools,
  and preserve resumed tool results that have no call IDs.
- Normalize parallel Anthropic tool history without false reorder warnings;
  retain diagnostics for missing, orphaned, duplicate and late results.
- Document the separate authentication requirement for Codex browser tools.

## 0.1.1

- **Configure Coding Agents** pre-selects only agents already set up for the
  gateway; other installed agents start unselected.
- The confirmation dialog lists only the agents that will change; details
  are in **Show diff** and in the report shown after applying.
- **Show diff** no longer covers the diff with the confirmation dialog; apply
  or cancel from a picker that stays open while the diffs stay scrollable.

## 0.1.0

First release.

- Use your GitHub Copilot models from Claude Code, Codex, Gemini CLI, Antigravity CLI, Kilo Code,
  Cline, DeepSeek Harness, Pi, Oh My Pi, Hermes Agent, OpenClaw and other agents through one local endpoint.
  Supports the OpenAI (Responses and Chat Completions), Anthropic Messages and
  Gemini APIs, with streaming, tools, reasoning and images.
- **Configure Coding Agents** sets up, updates or removes the gateway in your
  agents, with a backup of every file it changes.
- **Change Port** moves the gateway and offers to update your agents.
- **Share Gateway via Dev Tunnel** and **Manage Remote Upstreams** let you use
  one machine's Copilot models from another machine, protected by an API key.
- **Web Search and Fetch**: built-in web search and URL fetch for Claude Code,
  Codex and Gemini CLI through Exa, Firecrawl, Tavily, Jina AI or You.com, some
  without an API key.
- **Set Fallback Model** (`agentGateway.fallbackModel`) chooses the model used
  for model names you don't have; built-in aliases cover the internal Gemini
  names used by Gemini CLI and Antigravity CLI.
- Image links in requests are downloaded and passed to the model; requests and
  inline images have no size limit. Anthropic's `web_fetch` tool is run by the
  gateway with your web search engine. After a web search, a `Sources:` list is
  added to the answer.
- Model aliases, a status view, a 7-day error log, and `request-id` /
  `x-request-id` headers on every response. Errors use each API's own status
  codes and types (including 429 with `Retry-After` and Anthropic's 529
  overload). Prompts and keys are never logged.
