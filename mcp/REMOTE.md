# ChatGPT and Streamable HTTP

The X8 EQ server computes draft filters. It has no access to your X8 or phone. An assistant can return a recipe such as `X8EQ1 t5 2 vocal_up bass_down`. Paste this line into X8 Monitor to inspect the curve. Nothing is installed in ChatGPT or published by running the local tests.

**On Android**, use the [copy and preview workflow](README.md#try-a-draft-on-the-phone). OpenAI currently documents [custom MCP connections on ChatGPT web](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), subject to account eligibility and workspace policy. The mobile app can still exchange text manually.

## Run a local check

1. Use Node.js 20 or newer on the host containing this repository. From the repository root, `node tests/check_http.mjs` exercises two temporary loopback listeners and closes them. No device, third-party packages or credentials are needed.
2. Run `node mcp/http.mjs` from that same directory. Leave it running while testing. Its endpoint is `http://127.0.0.1:8938/mcp`. Set the optional environment variable `X8_MCP_PORT` to choose another local port.
3. In a local Streamable HTTP MCP client, connect using that exact URL. A browser address bar issues a GET, which returns 405 by design. A browser-based inspector may need its own local proxy. The endpoint rejects other web origins.
4. List the tools and call `x8_design_eq` with the following arguments. The expected result includes the recipe above, three active peak bands and a −5 dB manual preamp.

```json
{"device":"t5","intensity":2,"intents":["vocal_up","bass_down"]}
```

## Connect from an eligible ChatGPT workspace

The loopback address refers to the machine running the tools. A hosted client requires a connection to that machine. The preferred private option is [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels).

1. Follow OpenAI's tunnel guide on the machine running the server. Associate the tunnel with the intended workspace. Configure the tunnel client to reach the local URL above over HTTP. Leave `X8_PUBLIC_ORIGIN` unset. Alternatively, configure the tunnel to launch [the stdio server](README.md#connect-an-mcp-host) directly.
2. In [ChatGPT Plugins](https://chatgpt.com/plugins) on the web, select **+ → Add custom MCP server** if available. Choose **Tunnel** and the matching tunnel. The draft server itself has no account system. Keep tunnel credentials and workspace authorization outside the repository.
3. Review the three tool definitions in the [server guide](README.md), create the plugin and test in a new conversation. Use `@` to select it. Ask the assistant to “Use x8_design_eq for my T5, normal intensity, clearer vocals and less bass masking. Return the recipe on its own line.”
4. Check the recipe, preview the hardware choice and curve on Android and only then decide whether to keep the draft. Stop the local service and tunnel client to end access.

If the control is missing, use a compatible local MCP host or the copy workflow. See [OpenAI's connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt) for the available connection methods.

## Optional HTTPS reverse proxy

This server always binds to IPv4 loopback. It does not implement TLS, accounts, OAuth, quotas or rate limits. For a separately managed HTTPS endpoint, have a trusted gateway provide access control compatible with your host, TLS termination, request limits and rate limiting. Leave request-body logging disabled. Do not expose the device's LAN address, forward its ports or include device identifiers, keys or account details in tuning requests.

The gateway should forward only `/mcp` to the loopback server and preserve the public Host, Origin if supplied, Accept, Content-Type and MCP protocol headers. Configure the server's `X8_PUBLIC_ORIGIN` with the exact HTTPS origin, for example `https://eq.example.org` without a trailing slash. The client would use `https://eq.example.org/mcp`. Setting this variable replaces the local Host check and never opens a public port. The adapter ignores forwarded host headers. No reverse proxy or hosted access was provisioned or tested here.

## Verification and boundaries

The [MCP transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) accepts single UTF-8 JSON messages up to 16 KiB, returns JSON results and acknowledges notifications with HTTP 202. It does not issue session IDs, offer SSE streams, log messages, save requests or call AI providers. Other systems you choose to use, including your AI host and any tunnel or gateway, may process or retain the messages they handle.

Local integration testing with the Python MCP SDK 1.29.0 negotiated protocol version 2025-11-25, listed all three read-only tools, returned six built-in presets, generated both structured and text-based drafts, and rejected contradictory goals. A live ChatGPT connection remains unverified.
