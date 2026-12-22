const assert = require('node:assert/strict');
const Module = require('node:module');
const { test } = require('node:test');
const portuguese = require('../l10n/bundle.l10n.pt-br.json');

let catalog = {};

// Match the extension host's formatter, including how it handles nested braces.
// https://github.com/microsoft/vscode/blob/main/src/vs/base/common/strings.ts
function format(message, args) {
  return args.length ? message.replace(/{([^}]+)}/g, (match, key) => args[key] ?? match) : message;
}

const vscode = {
  CompletionItemKind: { Constant: 20, Function: 2, Method: 1, Property: 9 },
  l10n: { t: (message, ...args) => format(catalog[message] ?? message, args) }
};

// The compiled services import VS Code even when they run outside the desktop.
const load = Module._load;
Module._load = function (request, ...args) {
  return request === 'vscode' ? vscode : load.call(this, request, ...args);
};
let validateExpression, ParameterValidator;
try {
  ({ validateExpression } = require('../out/services/expressionEditor.js'));
  ({ ParameterValidator } = require('../out/services/parameterValidator.js'));
} finally {
  Module._load = load;
}

const empty = { fields: [], parameters: [], variables: [] };
const greeting = { name: 'GREETING', className: 'java.lang.String', isForPrompting: true };
const metadata = { ...empty, parameters: [greeting] };

const cases = [
  ['$P{MISSING}', 'UNKNOWN_P_REFERENCE', empty,
    "Parameter '$P{MISSING}' does not exist in the current report.",
    "Parâmetro '$P{MISSING}' não existe no relatório atual."],
  ['$F{MISSING}', 'UNKNOWN_F_REFERENCE', empty,
    "Field '$F{MISSING}' does not exist in the current report.",
    "Campo '$F{MISSING}' não existe no relatório atual."],
  ['$V{MISSING}', 'UNKNOWN_V_REFERENCE', empty,
    "Variable '$V{MISSING}' does not exist in the current report.",
    "Variável '$V{MISSING}' não existe no relatório atual."],
  ['$P!{  MISSING  }', 'UNKNOWN_P_REFERENCE', empty,
    "Parameter '$P{MISSING}' does not exist in the current report.",
    "Parâmetro '$P{MISSING}' não existe no relatório atual."],
  ['$P{GRETING}', 'UNKNOWN_P_REFERENCE', metadata,
    "Parameter '$P{GRETING}' does not exist in the current report. Did you mean $P{GREETING}?",
    "Parâmetro '$P{GRETING}' não existe no relatório atual. Você quis dizer $P{GREETING}?"],
  ['$R{}', 'EMPTY_JASPER_REF', empty,
    'Empty reference $R{}: specify the resource name.',
    'Referência $R{} vazia: informe o nome do recurso.'],
  ['$Z{NAME}', 'INVALID_JASPER_PREFIX', empty,
    "Invalid JasperReports reference prefix '$Z{'. Use $F{}, $P{}, $V{}, or $R{}.",
    "Prefixo de referência '$Z{' inválido no JasperReports. Use $F{}, $P{}, $V{} ou $R{}."],
  ['$X{IN}', 'SQL_ONLY_CLAUSE_IN_EXPR', empty,
    'The $X{...} clause is only valid in SQL queries (<queryString>), not in Java or Groovy expressions.',
    'A cláusula $X{...} é exclusiva de queries SQL (<queryString>) e não é válida em expressões Java/Groovy.'],
  ['$P{GREETING}.zqwxzqwx()', 'UNKNOWN_METHOD_FOR_TYPE', metadata,
    "Method 'zqwxzqwx()' is not recognized for type 'java.lang.String' of $P{GREETING}.",
    "O método 'zqwxzqwx()' não é reconhecido para o tipo 'java.lang.String' de $P{GREETING}."]
];

for (const [locale, messages] of [['en', {}], ['pt-br', portuguese]]) {
  test(locale + ' expression diagnostics show the complete reference', () => {
    catalog = messages;
    for (const [expression, code, report, english, pt] of cases) {
      const result = validateExpression(expression, report, { language: 'java' });
      const actual = result.diagnostics.find(diagnostic => diagnostic.code === code);
      assert.ok(actual, expression + ' must produce ' + code);
      assert.equal(actual.message, locale === 'en' ? english : pt, expression);
    }
    assert.deepEqual(validateExpression('$R{welcome}', empty, { language: 'java' }).diagnostics, []);
  });

  test(locale + ' field cross-check messages interpolate parameter names', () => {
    catalog = messages;
    const validator = new ParameterValidator();
    const field = { name: 'GREETING', javaClass: 'java.lang.String' };
    const message = (item, values) =>
      validator.validateFields([item], [greeting], values).get(item.name).message;

    assert.equal(
      message({ ...field, javaClass: 'java.lang.Integer' }),
      locale === 'en'
        ? 'Field type (Integer) is incompatible with parameter $P{GREETING} (String)'
        : 'Tipo do field (Integer) incompatível com parâmetro $P{GREETING} (String)'
    );
    assert.equal(
      message(field),
      locale === 'en' ? 'Associated parameter $P{GREETING} is required'
        : 'Parâmetro associado $P{GREETING} é obrigatório'
    );
    assert.equal(
      message(field, { GREETING: 'hello' }),
      locale === 'en' ? 'Compatible with $P{GREETING} (String)' : 'Compatível com $P{GREETING} (String)'
    );
  });
}

test('both runtime catalogs keep positional arguments visible to the VS Code formatter', () => {
  const args = Array.from({ length: 30 }, (_, index) => '<arg' + index + '>');
  for (const [english, translated] of Object.entries(portuguese)) {
    for (const message of [english, translated]) {
      assert.equal(
        format(message, args),
        message.replace(/\{(\d+)\}/g, (match, key) => args[key] ?? match),
        message
      );
    }
  }
});
