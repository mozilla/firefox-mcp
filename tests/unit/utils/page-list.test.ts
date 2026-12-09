import { describe, expect, it } from 'vitest';
import { formatPageList } from '@/utils/page-list.js';

const pages = [
  { title: 'First', url: 'https://example.com/first' },
  { title: 'Second', url: 'https://example.com/second' },
];

describe('formatPageList', () => {
  it('identifies the tab targeted by MCP tools', () => {
    expect(formatPageList(pages, 1)).toBe(
      '2 pages (MCP target: 1)\n [0] First (https://example.com/first)\n>[1] Second (https://example.com/second)'
    );
  });

  it('does not mark a content tab when the MCP target is privileged', () => {
    expect(formatPageList(pages, null)).toBe(
      '2 pages (MCP target: privileged context)\n [0] First (https://example.com/first)\n [1] Second (https://example.com/second)'
    );
  });

  it('reports an empty page list', () => {
    expect(formatPageList([], null)).toBe('No pages');
  });
});
