/**
 * Integration tests for restart_firefox, called through the MCP server
 */

import { afterEach, describe, expect, it } from 'vitest';
import { startMcpServer, type McpTestServer } from '../../helpers/mcp.js';

const SERVER_ARGS = [
  '--tools',
  'management',
  'launch',
  '--pref',
  'test.restart.cli=true',
  '--env',
  'TEST_RESTART_CLI=1',
];

describe('restart_firefox (MCP)', () => {
  let mcp: McpTestServer | undefined;

  afterEach(async () => {
    await mcp?.close();
    mcp = undefined;
  });

  it('keeps the CLI options when called before Firefox has started', async () => {
    mcp = await startMcpServer(SERVER_ARGS);

    await mcp.callTool('restart_firefox', { env: ['MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1'] });
    const info = await mcp.callTool('get_firefox_info');

    expect(info.isError).toBe(false);
    expect(info.text).toContain('test.restart.cli = true');
    expect(info.text).toContain('MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1');
    expect(info.text).toContain('Headless: Yes');
  });

  it('keeps the changes of an earlier call made before Firefox has started', async () => {
    mcp = await startMcpServer(SERVER_ARGS);

    await mcp.callTool('restart_firefox', { prefs: { 'test.restart.first': 1 } });
    await mcp.callTool('restart_firefox', { prefs: { 'test.restart.second': 2 } });
    const info = await mcp.callTool('get_firefox_info');

    expect(info.text).toContain('test.restart.cli = true');
    expect(info.text).toContain('test.restart.first = 1');
    expect(info.text).toContain('test.restart.second = 2');
  });

  it('keeps the changes of a restart when Firefox starts again', async () => {
    mcp = await startMcpServer(SERVER_ARGS);

    await mcp.callTool('get_firefox_info');
    await mcp.callTool('restart_firefox', { prefs: { 'test.restart.running': 'yes' } });
    await mcp.callTool('get_firefox_info');
    await mcp.callTool('close_firefox_session');
    const info = await mcp.callTool('get_firefox_info');

    expect(info.text).toContain('test.restart.cli = true');
    expect(info.text).toContain('test.restart.running = "yes"');
    expect(info.text).toContain('TEST_RESTART_CLI=1');
  });
});
