import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const OVERLAY_FILE = path.resolve(import.meta.dirname, '..', 'src', 'injected', 'overlay.js');

test('overlay script parses cleanly, exposes exact 6 sidebar mappings, and prevents awkward tooltip wrapping', () => {
  const source = fs.readFileSync(OVERLAY_FILE, 'utf8');

  // Verify CSS explicitly forbids mid-word Korean wrapping and portals outside React root
  assert.match(source, /white-space:\s*nowrap/);
  assert.match(source, /word-break:\s*keep-all/);
  assert.match(source, /position:\s*fixed/);

  // Execute in an isolated VM context without DOM to inspect exported controller helpers
  const sandbox = { window: {}, globalThis: {} };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(source, sandbox);

  const ctrl = sandbox.__antigravityCustom;
  assert.ok(ctrl);
  assert.deepEqual({ ...ctrl.getSidebarMap() }, {
    'New Conversation': '새 채팅',
    Automations: '예약',
    Customizations: '플러그인',
    Projects: '프로젝트',
    Conversations: '최근',
    Settings: '설정',
  });
  assert.deepEqual({ ...ctrl.getComposerPlaceholderMap() }, {
    'Ask anything, @ to mention, / for actions': 'Gemini와 함께 작업하세요',
  });
  assert.equal(ctrl.getPresetLabelMap, undefined);

  assert.equal(ctrl.translateLocalStatus('Thinking...'), '생각하는 중...');
  assert.equal(ctrl.translateLocalStatus('Reading SPEC.md'), 'SPEC.md 읽는 중');
  assert.equal(ctrl.translateLocalStatus('Thought for 8s'), '8초 동안 생각함');
  assert.equal(ctrl.translateLocalStatus('Starting live daemon'), 'live daemon 시작 중');
  assert.equal(typeof ctrl.resolveConfigSaved, 'function');
  assert.match(source, /ag-custom-settings-tab/);
  assert.match(source, /ag-custom-settings-panel/);
});
