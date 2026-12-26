import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { removeDir } from '../../helpers/fs.js';
import { startMcpServer } from '../../helpers/mcp.js';

it('waits for Firefox cleanup before exiting on stdin EOF', async ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-shutdown-'));
  onTestFinished(() => removeDir(dir));
  const log = join(dir, 'server.log');
  const mcp = await startMcpServer(['--log-file', log]);
  try {
    expect((await mcp.callTool('list_pages')).isError).toBe(false);
  } finally {
    await mcp.close();
  }

  expect(readFileSync(log, 'utf8')).toContain('Firefox DevTools closed');
});
