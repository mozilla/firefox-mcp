/**
 * Integration tests for the server lifecycle, called through the MCP server
 */

import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../../helpers/fs.js';
import { startMcpServer, type McpTestServer } from '../../helpers/mcp.js';

describe('server lifecycle (MCP)', () => {
  let mcp: McpTestServer | undefined;
  let logDir: string | undefined;

  afterEach(async () => {
    await mcp?.close().catch(() => {});
    mcp = undefined;
    if (logDir) {
      removeDir(logDir);
      logDir = undefined;
    }
  });

  it('starts Firefox once when the first tool calls run in parallel', async () => {
    logDir = mkdtempSync(join(tmpdir(), 'mcp-test-log-'));
    const logFile = join(logDir, 'server.log');
    mcp = await startMcpServer(['--tools', 'pages', '--log-file', logFile]);

    const results = await Promise.all([
      mcp.callTool('new_page', { url: 'about:blank?first' }),
      mcp.callTool('new_page', { url: 'about:blank?second' }),
    ]);
    const pages = await mcp.callTool('list_pages');

    expect(results.map((result) => result.isError)).toEqual([false, false]);
    expect(pages.text).toContain('about:blank?first');
    expect(pages.text).toContain('about:blank?second');
    const starts = readFileSync(logFile, 'utf8').match(/Initializing Firefox/g);
    expect(starts).toHaveLength(1);
  });
});
