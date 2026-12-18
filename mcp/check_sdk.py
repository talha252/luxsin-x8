"""Optional end-to-end interoperability check with Python MCP SDK 1.29.0."""
import asyncio
from pathlib import Path
import shutil

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def smoke():
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js 20 or newer is required")
    process = StdioServerParameters(
        command=node, args=[str(Path(__file__).resolve().with_name("server.mjs"))]
    )
    async with stdio_client(process) as (reader, writer):
        async with ClientSession(reader, writer) as client:
            info = await client.initialize()
            assert info.protocolVersion in {"2025-11-25", "2025-06-18"}
            await client.send_ping()
            tools = (await client.list_tools()).tools
            assert {t.name for t in tools} == {"x8_list_profiles", "x8_request_eq", "x8_design_eq"}
            local = await client.call_tool("x8_list_profiles", {})
            assert len(local.structuredContent["profiles"]) == 6
            args = {"device": "t5", "intensity": 2}
            text = await client.call_tool(
                "x8_request_eq", dict(args, text="Daha net vokal, daha az bas")
            )
            goals = await client.call_tool(
                "x8_design_eq", dict(args, intents=["vocal_up", "bass_down"])
            )
            assert not text.isError and not goals.isError
            assert text.structuredContent["preset"] == goals.structuredContent["preset"]
            assert goals.content[0].text == "X8EQ1 t5 2 vocal_up bass_down"
            assert goals.content[0].text == goals.structuredContent["recipe"]
            invalid = await client.call_tool(
                "x8_design_eq", dict(args, intents=["bass_up", "bass_down"])
            )
            assert invalid.isError
            print(f"PASS  Python MCP client, {info.protocolVersion}, stdio, ping, discovery, three tools, conflict rejection")


if __name__ == "__main__":
    asyncio.run(asyncio.wait_for(smoke(), timeout=15))
