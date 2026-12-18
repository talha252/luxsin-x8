# ChatGPT and Streamable HTTP

The X8 EQ server computes draft filters. It has no access to your X8 or phone. An assistant can return a recipe such as `X8EQ1 t5 2 vocal_up bass_down`. Transfer it through [AI EQ → Assistant (optional)](README.md#try-a-draft-on-the-phone). The phone previews the graph and handles any later device changes.

If your goal is to edit, audition or apply EQ directly, follow the [phone tutorial](../docs/EQ-Tutorial.md). Those actions work without an MCP connection. A host that launches local processes can use [stdio](README.md#connect-an-mcp-host). Use this HTTP guide for a host that expects a URL.

## Run a local check

1. Use Node.js 20 or newer on the host containing this repository. From the repository root, `node tests/check_http.mjs` exercises two temporary loopback listeners and closes them. No device, third-party packages or credentials are needed.
2. Run `node mcp/http.mjs` from that same directory. Leave it running while testing. Its endpoint is `http://127.0.0.1:8938/mcp`. Set the optional environment variable `X8_MCP_PORT` to choose another local port.
3. Connect a local Streamable HTTP MCP client to that exact URL. Use the numeric loopback address. The server checks the host and port on every request, even when a different name resolves to the same address.
4. List the tools and call `x8_design_eq` with the following arguments. The expected result includes the recipe above, three active peak bands and a −5 dB manual preamp.

```json
{"device":"t5","intensity":2,"intents":["vocal_up","bass_down"]}
```

## Connect from an eligible ChatGPT workspace

The loopback URL works on the machine running the tools. For a hosted assistant, first check [custom connection availability](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) and your workspace policy. Running the local tests leaves the assistant unconnected.

1. If a private tunnel is available, follow the [Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) on the machine running the server. Associate it with the intended workspace and target the loopback URL. Leave `X8_PUBLIC_ORIGIN` unset for that URL.
2. Use the [connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt) to register the tunnel in the intended workspace. Keep credentials outside this repository. Confirm that discovery lists only the [three expected tools](README.md#tool-contract).
3. In a new conversation, select the connection and ask “Use x8_design_eq for my T5 at intensity 2 with vocal_up and bass_down. Return only the recipe.” Check the tool trace and compare its result with the local check above.
4. Review the model, intensity, preamp and curve on Android. Stop the tunnel and local process when you are finished.

If the workspace does not offer this option, use a local MCP host or the phone's manual recipe exchange.

## Diagnose a local connection

The adapter accepts one UTF-8 JSON-RPC message per POST and returns a single JSON response. A notification receives HTTP 202 without a body. A tool error can arrive in a successful HTTP response. Inspect `result.isError` and the text returned by the tool before using a recipe.

| Status | What to check |
| --- | --- |
| 400 | Send a single JSON-RPC 2.0 object. If present, `MCP-Protocol-Version` must be `2025-11-25` or `2025-06-18`. |
| 403 | Match the exact `Host` and, if supplied, `Origin`. A page hosted on another origin cannot call this listener directly. |
| 404 | Use exactly `/mcp` with no query or trailing slash. Omit `MCP-Session-Id`. The server is stateless. |
| 405 | Use POST. Opening the address in a browser sends GET, so a 405 there is expected. |
| 406 | Include both `application/json` and `text/event-stream` in `Accept`, even though replies use JSON. |
| 413 | Keep the complete request at or below 16 KiB. |
| 415 | Use `Content-Type: application/json` with optional UTF-8 charset and an uncompressed body. |

## Optional HTTPS reverse proxy

This server always binds to IPv4 loopback. It does not implement TLS, accounts, OAuth, quotas or rate limits. For a separately managed HTTPS endpoint, have a trusted gateway provide access control compatible with your host, TLS termination, request limits and rate limiting. Leave request-body logging disabled. Do not expose the device's LAN address, forward its ports or include device identifiers, keys or account details in tuning requests.

The gateway should forward only `/mcp` to the loopback server and preserve the public Host, Origin if supplied, Accept, Content-Type and MCP protocol headers. Configure the server's `X8_PUBLIC_ORIGIN` with the exact HTTPS origin, for example `https://eq.example.org` without a trailing slash. The client would use `https://eq.example.org/mcp`. Setting this variable replaces the local Host check and never opens a public port. The adapter ignores forwarded host headers. No reverse proxy or hosted access was provisioned or tested here.

## Verification and boundaries

The [MCP transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) implementation does not issue session IDs, offer SSE streams, log message bodies, save requests or call AI providers. Your assistant host, tunnel or gateway may process or retain messages.

The local Node HTTP check covers the loopback server and simulated proxy headers. The separate `python3 -B mcp/check_sdk.py` check uses stdio. With Python MCP SDK 1.29.0 it negotiated version 2025-11-25, listed three tools and six profiles, generated structured and text-based drafts and rejected contradictory goals. A hosted ChatGPT connection remains unverified.
