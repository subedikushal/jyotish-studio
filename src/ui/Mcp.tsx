/**
 * The MCP connector page: the address of this site's remote MCP server and the steps that connect each
 * AI app or coding agent to it, with what is sent when one is used. The commands and the steps were
 * checked against each vendor's documentation on 25 November 2026; recheck them there before editing.
 */
import { useState } from "react";
import { Card, Field, ViewHead } from "./common";
import { tx } from "./i18n/translate";

const deployed =
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1";
const url = deployed ? `${window.location.origin}/mcp` : "https://<site-address>/mcp";

function CopyButton({ text, small = true }: { text: string; small?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`btn${small ? " small" : ""}`}
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }).catch(() => undefined);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Snippet({ code }: { code: string }) {
  return (
    <div className="snippet">
      <pre>{code}</pre>
      <CopyButton text={code} />
    </div>
  );
}

export function McpView() {
  return (
    <>
      <ViewHead title="MCP connector" text="Connect an AI app or a coding agent to Jyotish Studio. It asks this site for the calculated facts of a kundali and does the reading itself." />
      <Card title="Address">
        <div className="prose">
          <p>The connector is a remote MCP server (Streamable HTTP). It needs no account, key or sign-in.</p>
        </div>
        {deployed ? (
          <div className="row" style={{ marginBottom: 12, maxWidth: 480 }}>
            <div className="grow">
              <Field label="MCP server address">
                <input type="text" readOnly value={url} className="mono" onFocus={(e) => e.currentTarget.select()} />
              </Field>
            </div>
            <CopyButton text={url} small={false} />
          </div>
        ) : (
          <div className="prose">
            <p>The connector address is shown on the deployed site.</p>
            <p>The examples below use a placeholder in its place.</p>
          </div>
        )}
      </Card>
      <div className="grid two" style={{ marginTop: 16 }}>
        <Card title="Claude (web, desktop and mobile apps)">
          <div className="prose">
            <ol>
              <li>Open Customize, then Connectors.</li>
              <li>Select "+ Add", then "Add custom connector".</li>
              <li>Enter a name, such as Jyotish Studio, and the address above, then select Continue.</li>
              <li>On the screens that follow, choose "No sign in" under Authentication, then select Add.</li>
            </ol>
            <p>In a conversation, turn it on from the "+" button, under Connectors.</p>
            <p>Custom connectors are available on every Claude plan; the Free plan allows one. On Team and Enterprise plans an owner adds the connector under Organization settings first.</p>
          </div>
        </Card>
        <Card title="Claude Code">
          <div className="prose">
            <p>Run this in a terminal. It adds the connector for every project.</p>
          </div>
          <Snippet code={`claude mcp add --transport http jyotish --scope user ${url}`} />
          <div className="prose">
            <p>{tx("Inside {0}, /mcp shows whether it is connected.", "Claude Code")}</p>
          </div>
        </Card>
        <Card title="Codex (CLI, IDE extension and ChatGPT desktop app)">
          <div className="prose">
            <p>Run this in a terminal.</p>
          </div>
          <Snippet code={`codex mcp add jyotish --url ${url}`} />
          <div className="prose">
            <p>{tx("Or add this to {0}:", "~/.codex/config.toml")}</p>
          </div>
          <Snippet code={`[mcp_servers.jyotish]\nurl = "${url}"`} />
          <div className="prose">
            <p>The CLI, the IDE extension and the ChatGPT desktop app share this file.</p>
            <p>{tx("Inside {0}, /mcp shows whether it is connected.", "Codex")}</p>
          </div>
        </Card>
        <Card title="ChatGPT (web)">
          <div className="prose">
            <p>Custom MCP servers are for Business, Enterprise and Edu workspaces, where an admin or owner adds them.</p>
            <ol>
              <li>Open Plugins.</li>
              <li>Select the plus button, then "Add custom MCP server".</li>
              <li>Enter a name and the address above. The server needs no authentication.</li>
              <li>Tick the risk notice and select "Create as a plugin".</li>
            </ol>
          </div>
        </Card>
        <Card title="Cursor">
          <div className="prose">
            <p>{tx("Add this to {0} (every project) or {1} (one project):", "~/.cursor/mcp.json", ".cursor/mcp.json")}</p>
          </div>
          <Snippet code={JSON.stringify({ mcpServers: { jyotish: { url } } }, null, 2)} />
        </Card>
        <Card title="VS Code (GitHub Copilot)">
          <div className="prose">
            <ol>
              <li>Open the Command Palette and run "MCP: Add Server".</li>
              <li>Choose "HTTP (HTTP or Server-Sent Events)" and enter the address above.</li>
              <li>Give it an ID, such as jyotish, and choose Global to use it in every workspace.</li>
            </ol>
          </div>
        </Card>
        <Card title="Gemini CLI">
          <div className="prose">
            <p>Run this in a terminal. It adds the connector for every project.</p>
          </div>
          <Snippet code={`gemini mcp add --transport http --scope user jyotish ${url}`} />
          <div className="prose">
            <p>{tx("Inside {0}, /mcp shows whether it is connected.", "Gemini CLI")}</p>
          </div>
        </Card>
        <Card title="Antigravity CLI">
          <div className="prose">
            <p>{tx("Add this to {0} (every project) or {1} (one project):", "~/.gemini/config/mcp_config.json", ".agents/mcp_config.json")}</p>
          </div>
          <Snippet code={JSON.stringify({ mcpServers: { jyotish: { serverUrl: url } } }, null, 2)} />
          <div className="prose">
            <p>{tx("Inside {0}, /mcp shows whether it is connected.", "Antigravity CLI")}</p>
          </div>
        </Card>
        <Card title="Devin CLI">
          <div className="prose">
            <p>Run this in a terminal. It adds the connector for every project.</p>
          </div>
          <Snippet code={`devin mcp add -s user jyotish ${url}`} />
        </Card>
        <Card title="Other MCP clients">
          <div className="prose">
            <p>Any client that supports remote MCP servers over Streamable HTTP can connect. Give it the address above; no key or sign-in is needed.</p>
          </div>
        </Card>
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <Card title="Try it">
          <div className="prose">
            <p>Once it is connected, ask in your own words. For example:</p>
            <ul>
              <li>Make my kundali: born 15 Baishakh 2050 B.S., 6:20 in the morning, Pokhara.</li>
              <li>Which dasha am I in now, and when does it end?</li>
              <li>What is today's tithi in Kathmandu?</li>
            </ul>
            <p>The connector has 17 read-only tools, among them place search, the kundali, divisional charts, all 49 dasha systems, yogas, strengths, ashtakavarga, transits, annual charts, panchanga, KP and matching. They return calculated facts only; the reading is your AI app's own.</p>
          </div>
        </Card>
        <Card title="What is sent">
          <div className="prose">
            <p>The website still runs entirely in your browser and nothing you enter here leaves this device. When you use the connector, your AI app sends the birth date, time and place (and the gender, if you give it) to this server, which calculates and answers without storing them, and your AI app's provider sees them as part of the conversation. No name is asked for.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
