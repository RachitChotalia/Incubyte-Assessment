// @vitest-environment node
import { describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config.js';

describe('Vite configuration', () => {
  it('proxies /api requests to the Express backend on port 5000', () => {
    expect(viteConfig.server?.proxy?.['/api']).toEqual({
      target: 'http://localhost:5000',
      changeOrigin: true,
    });
  });
});
