import assert from 'node:assert/strict';
import test from 'node:test';
import { embeddedToolUrl, getQualityControlTools } from '../src/services/dataQCTools.js';

const origin = 'http://localhost';

test('Data QC lists enabled registered QC tools with safe same-origin URLs', () => {
  const { tools, invalidCount } = getQualityControlTools([
    { id: 'omicsqc', name: 'OmicsQC', category: 'Quality Control', url: '/omicsqc/', embed: true },
    { id: 'other', name: 'Other QC', category: 'quality control', url: '/other/' },
    { id: 'hidden', name: 'Hidden', category: 'Quality Control', url: '/hidden/', enabled: false },
    { id: 'example', name: 'Example', category: 'Test Bench', url: '/example/' },
    { id: 'bad', name: 'Bad', category: 'Quality Control', url: '//example.com/' },
    { id: 'bad-fields', name: 'Bad fields', category: 'Quality Control', url: '/bad/', description: {} },
    { id: 'omicsqc', name: 'Duplicate', category: 'Quality Control', url: '/duplicate/' }
  ], origin);
  assert.deepEqual(tools.map(tool => tool.id), ['omicsqc', 'other']);
  assert.equal(invalidCount, 3);
  assert.equal(tools[0].embed, true);
});

test('embedding preserves the tool URL and sets the shared-navigation flag', () => {
  assert.equal(
    embeddedToolUrl('/omicsqc/?view=default#results', origin),
    '/omicsqc/?view=default&cvdlink_embed=1#results'
  );
});
