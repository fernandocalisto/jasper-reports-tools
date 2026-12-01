const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const portuguese = require('../l10n/bundle.l10n.pt-br.json');
const sharedLocalize = fs.readFileSync(path.join(root, 'webviews/shared/localize.js'), 'utf8');
const jobEditor = fs.readFileSync(path.join(root, 'webviews/scheduler-job-editor/main.js'), 'utf8');
const triggerEditor = fs.readFileSync(path.join(root, 'webviews/scheduler-trigger-editor/main.js'), 'utf8');

let catalog = {};
const vscode = {
  l10n: {
    t(message, ...args) {
      const template = catalog[message] ?? message;
      return template.replace(/\{(\d+)\}/g, (token, index) => args[index] ?? token);
    }
  }
};
const load = Module._load;
Module._load = function (request, ...args) {
  return request === 'vscode' ? vscode : load.call(this, request, ...args);
};
let validateQuartzCronExpression;
try {
  ({ validateQuartzCronExpression } = require('../out/services/jasperServerScheduler.js'));
} finally {
  Module._load = load;
}

function webviewTranslator(messages) {
  const window = {};
  const document = { querySelector: () => ({ content: JSON.stringify(messages) }) };
  vm.runInNewContext(sharedLocalize, { window, document });
  return window.jasperLocalize;
}

function summaryFormatter(t) {
  const start = jobEditor.indexOf('function formatTriggerSummary(');
  const end = jobEditor.indexOf('function renderTriggersList()', start);
  assert.ok(start >= 0 && end > start);
  return vm.runInNewContext('(' + jobEditor.slice(start, end).trim() + ')', { t });
}

function element() {
  return {
    children: [],
    listeners: {},
    classList: { add() {}, remove() {} },
    appendChild(child) { this.children.push(child); },
    addEventListener(name, callback) { this.listeners[name] = callback; }
  };
}

function triggerController(t) {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    createElement() { return element(); }
  };
  const window = { jasperLocalize: t };
  vm.runInNewContext(triggerEditor, { window, document });
  const posted = [];
  const controller = window.JasperTriggerEditor.createController({ postMessage: message => posted.push(message) });
  return { controller, elements, posted };
}

for (const [locale, messages, calendar] of [
  ['en', {}, 'Calendar'],
  ['pt-br', portuguese, 'Calendário']
]) {
  test(locale + ' calendar summaries preserve names and render localized fallbacks', () => {
    const t = webviewTranslator(messages);
    const format = summaryFormatter(t);
    const base = { type: 'CALENDAR', cronExpression: '0 0 6 ? * MON-FRI *' };
    assert.equal(format({ ...base, calendarName: 'Holidays' }),
      '📅 Calendar: Holidays (0 0 6 ? * MON-FRI *)');
    assert.equal(format({ ...base, calendarName: '' }),
      `📅 Calendar: ${calendar} (0 0 6 ? * MON-FRI *)`);
    assert.equal(format(base), `📅 Calendar: ${calendar} (0 0 6 ? * MON-FRI *)`);
    assert.equal(format({ type: 'CRON', cronExpression: '0 0 6 ? * MON-FRI *' }),
      '⏰ Cron: 0 0 6 ? * MON-FRI *');
    assert.equal(format({ type: 'SIMPLE', repeatInterval: 3600000, repeatCount: 2 }),
      '🔁 Simple: 1h x 2');
    assert.equal(t('Missing localization key'), 'Missing localization key');
  });

  test(locale + ' applies only a valid cron expression', () => {
    catalog = messages;
    const invalid = validateQuartzCronExpression('0 0 6 *');
    assert.equal(invalid.valid, false);
    assert.equal(invalid.suggestedExpression, '0 0 6 ? * MON-FRI *');
    assert.notEqual(invalid.suggestion, invalid.suggestedExpression);

    const ui = triggerController(webviewTranslator(messages));
    ui.controller.renderCronValidationResult(invalid);
    const box = ui.elements.get('cronValidationBox');
    const row = box.children.at(-1);
    assert.equal(row.children[0].textContent, (locale === 'en' ? 'Suggestion: ' : 'Sugestão: ') + invalid.suggestion);
    assert.equal(row.children[1].textContent, locale === 'en' ? 'Apply Suggestion' : 'Aplicar Sugestão');
    row.children[1].listeners.click();

    const inserted = ui.elements.get('triggerCronExpr').value;
    assert.equal(inserted, '0 0 6 ? * MON-FRI *');
    assert.equal(ui.posted.at(-1).cronExpression, inserted);
    assert.equal(validateQuartzCronExpression(inserted).valid, true);

    const guidanceOnly = validateQuartzCronExpression('? 0 6 ? * MON-FRI *');
    assert.equal(guidanceOnly.valid, false);
    assert.equal(guidanceOnly.suggestedExpression, undefined);
    ui.controller.renderCronValidationResult(guidanceOnly);
    assert.equal(ui.elements.get('cronValidationBox').children.at(-1).children.length, 1);
  });
}
