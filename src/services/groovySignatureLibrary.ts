import * as vscode from 'vscode';
import {
  JAVA_STANDARD_LIBRARY,
  JAVA_STATIC_MEMBERS,
  JavaMember
} from './javaSignatureLibrary';
import { JrxmlField, JrxmlMetadata, JrxmlParameter, JrxmlVariable } from './jrxmlParser';

export interface GroovyMember extends JavaMember {
  returnType?: string;
  insertText?: string;
  isGroovyOnly?: boolean;
  category?: 'java' | 'groovy-gdk' | 'groovy-operator' | 'jasper-builtin' | 'static';
}

export interface GroovyOperatorInfo {
  operator: string;
  label: string;
  signature: string;
  description: string;
  doc: string;
  insertText: string;
  returnType?: string;
}

export interface ExpressionSnippetDefinition {
  prefix: string;
  label: string;
  description: string;
  expansion: string;
  doc: string;
  expectedType?: string;
}

/**
 * Variáveis nativas (built-in) do JasperReports sempre disponíveis em `$V{...}`.
 */
export const JASPER_BUILTIN_VARIABLES: JrxmlVariable[] = [
  {
    name: 'PAGE_NUMBER',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Current page number (or total page count when evaluationTime="Report")')
  },
  {
    name: 'PAGE_COUNT',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Number of records processed on the current page')
  },
  {
    name: 'COLUMN_NUMBER',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Current column number in the multi-column layout')
  },
  {
    name: 'COLUMN_COUNT',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Number of records processed in the current column')
  },
  {
    name: 'REPORT_COUNT',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Running total of records processed in the report')
  },
  {
    name: 'MASTER_CURRENT_PAGE',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Current page number of the master report')
  },
  {
    name: 'MASTER_TOTAL_PAGES',
    className: 'java.lang.Integer',
    description: vscode.l10n.t('Total page count of the master report')
  }
];

/**
 * Parâmetros nativos (built-in) do JasperReports sempre disponíveis em `$P{...}`.
 */
export const JASPER_BUILTIN_PARAMETERS: JrxmlParameter[] = [
  {
    name: 'SUBREPORT_DIR',
    className: 'java.lang.String',
    defaultValue: './',
    description: vscode.l10n.t('Base directory for compiled subreports (.jasper)'),
    isForPrompting: false
  },
  {
    name: 'REPORT_CONNECTION',
    className: 'java.sql.Connection',
    description: vscode.l10n.t('Active JDBC connection used by the report'),
    isForPrompting: false
  },
  {
    name: 'REPORT_DATA_SOURCE',
    className: 'net.sf.jasperreports.engine.JRDataSource',
    description: vscode.l10n.t('Main report data source'),
    isForPrompting: false
  },
  {
    name: 'REPORT_LOCALE',
    className: 'java.util.Locale',
    description: vscode.l10n.t('Report execution locale (e.g. pt_BR)'),
    isForPrompting: false
  },
  {
    name: 'REPORT_TIME_ZONE',
    className: 'java.util.TimeZone',
    description: vscode.l10n.t('Time zone used for date formatting'),
    isForPrompting: false
  },
  {
    name: 'REPORT_PARAMETERS_MAP',
    className: 'java.util.Map',
    description: vscode.l10n.t('Map of all parameters passed to the report'),
    isForPrompting: false
  },
  {
    name: 'IS_IGNORE_PAGINATION',
    className: 'java.lang.Boolean',
    defaultValue: 'false',
    description: vscode.l10n.t('When true, generates the report as one continuous page'),
    isForPrompting: false
  }
];

/**
 * Snippets de Expressão exigidos na Etapa 9 (3.4 Snippets de Expressão).
 */
export const EXPRESSION_SNIPPETS: ExpressionSnippetDefinition[] = [
  {
    prefix: 'if',
    label: vscode.l10n.t('if — Ternary null check'),
    description: vscode.l10n.t('Checks whether the field is non-null before displaying it'),
    expansion: '$F{CAMPO} != null ? $F{CAMPO} : ""',
    doc: vscode.l10n.t('Expands a ternary expression that checks whether `$F{CAMPO}` is non-null.'),
    expectedType: 'java.lang.Object'
  },
  {
    prefix: 'fmt',
    label: 'fmt — Formatar Data (SimpleDateFormat)',
    description: vscode.l10n.t('Formats a date using the Brazilian dd/MM/yyyy pattern'),
    expansion: 'new java.text.SimpleDateFormat("dd/MM/yyyy").format($F{DATA})',
    doc: vscode.l10n.t('Formats a `java.util.Date` or `java.sql.Timestamp` field as `dd/MM/yyyy`.'),
    expectedType: 'java.lang.String'
  },
  {
    prefix: 'money',
    label: vscode.l10n.t('money — Format currency (DecimalFormat)'),
    description: vscode.l10n.t('Formats a number or BigDecimal using #,##0.00'),
    expansion: 'new java.text.DecimalFormat("#,##0.00").format($F{VALOR})',
    doc: vscode.l10n.t('Formats a numeric value (`BigDecimal`, `Double`, `Number`) with two decimal places and a thousands separator.'),
    expectedType: 'java.lang.String'
  },
  {
    prefix: 'nullsafe',
    label: vscode.l10n.t('nullsafe — Groovy safe navigation (?. / ?:)'),
    description: vscode.l10n.t('Converts to String using safe navigation (?.) and Elvis (?:)'),
    expansion: '$F{CAMPO}?.toString() ?: ""',
    doc: vscode.l10n.t('Uses the Groovy safe navigation (`?.`) and Elvis (`?:`) operators to avoid a `NullPointerException`.'),
    expectedType: 'java.lang.String'
  },
  {
    prefix: 'cond',
    label: vscode.l10n.t('cond — Boolean conditional SIM / NÃO'),
    description: vscode.l10n.t('Returns "SIM" or "NÃO" according to a boolean condition'),
    expansion: '$F{COND} ? "SIM" : "NÃO"',
    doc: vscode.l10n.t('Evaluates a boolean condition and returns `"SIM"` for true or `"NÃO"` for false.'),
    expectedType: 'java.lang.String'
  }
];

/**
 * Operadores específicos da linguagem Groovy para expressões JasperReports.
 */
export const GROOVY_OPERATORS: GroovyOperatorInfo[] = [
  {
    operator: '?.',
    label: '?. (Safe Navigation)',
    signature: 'objeto?.metodo()',
    description: vscode.l10n.t('Null-safe navigation (Groovy)'),
    doc: vscode.l10n.t('Avoids a `NullPointerException` by returning `null` without evaluating the member on the right when the left expression is `null`.'),
    insertText: '?.',
    returnType: 'java.lang.Object'
  },
  {
    operator: '?:',
    label: '?: (Elvis Operator)',
    signature: 'valor ?: valorPadrao',
    description: vscode.l10n.t('Elvis operator — fallback for a null or falsey value (Groovy)'),
    doc: vscode.l10n.t('Returns the left operand if it is truthy under Groovy Truth. Otherwise returns the right operand.'),
    insertText: ' ?: ',
    returnType: 'java.lang.Object'
  },
  {
    operator: '*.',
    label: '*. (Spread-Dot)',
    signature: 'colecao*.propriedade',
    description: vscode.l10n.t('Applies a property or method to every item in a collection (Groovy)'),
    doc: vscode.l10n.t('Equivalent to `colecao.collect { it?.propriedade }`. Extracts an attribute from every element in a list.'),
    insertText: '*.',
    returnType: 'java.util.List'
  },
  {
    operator: '**. ',
    label: '** (Spread-All / Power)',
    signature: 'objeto.**propriedade / base ** exp',
    description: vscode.l10n.t('Deep search or exponentiation in Groovy'),
    doc: vscode.l10n.t('Groovy operator for recursive property search or numeric exponentiation.'),
    insertText: '**',
    returnType: 'java.lang.Object'
  },
  {
    operator: '<=>',
    label: '<=> (Spaceship)',
    signature: 'a <=> b',
    description: vscode.l10n.t('Null-safe compareTo comparison (-1, 0, 1)'),
    doc: vscode.l10n.t('Delegates to `compareTo` with null handling. Returns `-1` if `a < b`, `0` if `a == b`, or `1` if `a > b`.'),
    insertText: ' <=> ',
    returnType: 'java.lang.Integer'
  },
  {
    operator: '==~',
    label: '==~ (Regex Match)',
    signature: 'texto ==~ /padrao/',
    description: vscode.l10n.t('Checks for a full regular expression match (boolean)'),
    doc: vscode.l10n.t('Returns `true` if the entire string matches the regular expression.'),
    insertText: ' ==~ ',
    returnType: 'java.lang.Boolean'
  },
  {
    operator: '=~',
    label: '=~ (Regex Find)',
    signature: 'texto =~ /padrao/',
    description: vscode.l10n.t('Creates a Matcher for a regular expression search'),
    doc: vscode.l10n.t('Creates a `java.util.regex.Matcher` that can be used in a boolean context.'),
    insertText: ' =~ ',
    returnType: 'java.util.regex.Matcher'
  }
];

/**
 * Métodos GDK (Groovy Development Kit) estendidos por tipo Java.
 */
export const GROOVY_GDK_METHODS: Record<string, GroovyMember[]> = {
  'java.lang.Object': [
    {
      name: 'collect',
      kind: vscode.CompletionItemKind.Method,
      signature: 'collect { it -> ... }: List',
      description: 'Transforma elementos (map Groovy)',
      doc: vscode.l10n.t('Applies the closure to each element and returns a new `List` of the results.'),
      returnType: 'java.util.List',
      insertText: 'collect { it }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'findAll',
      kind: vscode.CompletionItemKind.Method,
      signature: 'findAll { it -> ... }: Collection',
      description: 'Filtra elementos (filter Groovy)',
      doc: vscode.l10n.t('Returns all elements that satisfy the closure\'s boolean condition.'),
      returnType: 'java.util.List',
      insertText: 'findAll { it != null }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'find',
      kind: vscode.CompletionItemKind.Method,
      signature: 'find { it -> ... }: Object',
      description: vscode.l10n.t('Finds the first matching element'),
      doc: vscode.l10n.t('Returns the first element that satisfies the closure predicate, or `null`.'),
      returnType: 'java.lang.Object',
      insertText: 'find { it != null }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'sum',
      kind: vscode.CompletionItemKind.Method,
      signature: 'sum(): Object',
      description: vscode.l10n.t('Sums collection elements (Groovy)'),
      doc: vscode.l10n.t('Sums the collection elements or the results of applying the closure to each item.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'sum()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'groupBy',
      kind: vscode.CompletionItemKind.Method,
      signature: 'groupBy { it -> ... }: Map',
      description: vscode.l10n.t('Groups elements by key (Groovy)'),
      doc: vscode.l10n.t('Groups collection elements into a `Map` using the closure result as the key.'),
      returnType: 'java.util.Map',
      insertText: 'groupBy { it }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'any',
      kind: vscode.CompletionItemKind.Method,
      signature: 'any { it -> ... }: boolean',
      description: vscode.l10n.t('Any element satisfies the condition'),
      doc: vscode.l10n.t('Returns `true` if at least one element satisfies the predicate.'),
      returnType: 'java.lang.Boolean',
      insertText: 'any { it != null }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'every',
      kind: vscode.CompletionItemKind.Method,
      signature: 'every { it -> ... }: boolean',
      description: vscode.l10n.t('All elements satisfy the condition'),
      doc: vscode.l10n.t('Returns `true` if all elements satisfy the predicate.'),
      returnType: 'java.lang.Boolean',
      insertText: 'every { it != null }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'with',
      kind: vscode.CompletionItemKind.Method,
      signature: 'with { ... }: Object',
      description: vscode.l10n.t('Runs a closure in the object\'s context'),
      doc: vscode.l10n.t('Lets the closure access the object\'s properties and methods directly.'),
      returnType: 'java.lang.Object',
      insertText: 'with { it }',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'asBoolean',
      kind: vscode.CompletionItemKind.Method,
      signature: 'asBoolean(): boolean',
      description: 'Avalia Groovy Truth',
      doc: vscode.l10n.t('Converts the object to `boolean` using Groovy Truth (nonempty strings, nonzero numbers, and nonempty collections are `true`).'),
      returnType: 'java.lang.Boolean',
      insertText: 'asBoolean()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    }
  ],
  'java.lang.String': [
    {
      name: 'capitalize',
      kind: vscode.CompletionItemKind.Method,
      signature: 'capitalize(): String',
      description: vscode.l10n.t('Uppercase first letter (Groovy)'),
      doc: vscode.l10n.t('Converts the first character of the `String` to uppercase.'),
      returnType: 'java.lang.String',
      insertText: 'capitalize()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'uncapitalize',
      kind: vscode.CompletionItemKind.Method,
      signature: 'uncapitalize(): String',
      description: vscode.l10n.t('Lowercase first letter (Groovy)'),
      doc: vscode.l10n.t('Converts the first character of the `String` to lowercase.'),
      returnType: 'java.lang.String',
      insertText: 'uncapitalize()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'padLeft',
      kind: vscode.CompletionItemKind.Method,
      signature: 'padLeft(Number, String): String',
      description: vscode.l10n.t('Left padding (Groovy)'),
      doc: vscode.l10n.t('Pads the string on the left to the specified length (e.g. `padLeft(5, "0")`).'),
      returnType: 'java.lang.String',
      insertText: 'padLeft(10, "0")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'padRight',
      kind: vscode.CompletionItemKind.Method,
      signature: 'padRight(Number, String): String',
      description: vscode.l10n.t('Right padding (Groovy)'),
      doc: vscode.l10n.t('Pads the string on the right to the specified length.'),
      returnType: 'java.lang.String',
      insertText: 'padRight(10, " ")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'center',
      kind: vscode.CompletionItemKind.Method,
      signature: 'center(Number, String): String',
      description: 'Centraliza string (Groovy)',
      doc: vscode.l10n.t('Centers the string within the requested width using the specified padding character.'),
      returnType: 'java.lang.String',
      insertText: 'center(20, " ")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'reverse',
      kind: vscode.CompletionItemKind.Method,
      signature: 'reverse(): String',
      description: 'Inverte os caracteres (Groovy)',
      doc: vscode.l10n.t('Returns a new `String` with the characters in reverse order.'),
      returnType: 'java.lang.String',
      insertText: 'reverse()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'toInteger',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toInteger(): Integer',
      description: vscode.l10n.t('Converts String to Integer (Groovy)'),
      doc: vscode.l10n.t('Parses the string and returns a `java.lang.Integer`.'),
      returnType: 'java.lang.Integer',
      insertText: 'toInteger()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'toBigDecimal',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toBigDecimal(): BigDecimal',
      description: vscode.l10n.t('Converts String to BigDecimal (Groovy)'),
      doc: vscode.l10n.t('Parses the string and returns a `java.math.BigDecimal`.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'toBigDecimal()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'toDouble',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toDouble(): Double',
      description: vscode.l10n.t('Converts String to Double (Groovy)'),
      doc: vscode.l10n.t('Parses the string and returns a `java.lang.Double`.'),
      returnType: 'java.lang.Double',
      insertText: 'toDouble()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'toBoolean',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toBoolean(): Boolean',
      description: vscode.l10n.t('Converts String to Boolean (Groovy)'),
      doc: vscode.l10n.t('Returns `true` if the string is `"true"`, `"1"`, or `"y"` (case-insensitive).'),
      returnType: 'java.lang.Boolean',
      insertText: 'toBoolean()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'isNumber',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isNumber(): boolean',
      description: vscode.l10n.t('Checks whether the string is numeric (Groovy)'),
      doc: vscode.l10n.t('Returns `true` if the string can be converted to a valid number.'),
      returnType: 'java.lang.Boolean',
      insertText: 'isNumber()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'isBlank',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isBlank(): boolean',
      description: vscode.l10n.t('Checks whether the string is blank'),
      doc: vscode.l10n.t('Returns `true` if the string is empty or contains only whitespace.'),
      returnType: 'java.lang.Boolean',
      insertText: 'isBlank()',
      isGroovyOnly: false,
      category: 'java'
    },
    {
      name: 'take',
      kind: vscode.CompletionItemKind.Method,
      signature: 'take(int): String',
      description: 'Primeiros N caracteres (Groovy)',
      doc: vscode.l10n.t('Safely returns a substring containing the first `n` characters.'),
      returnType: 'java.lang.String',
      insertText: 'take(10)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'drop',
      kind: vscode.CompletionItemKind.Method,
      signature: 'drop(int): String',
      description: 'Remove primeiros N caracteres (Groovy)',
      doc: vscode.l10n.t('Returns the string without the first `n` characters.'),
      returnType: 'java.lang.String',
      insertText: 'drop(1)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'tokenize',
      kind: vscode.CompletionItemKind.Method,
      signature: 'tokenize(String): List<String>',
      description: vscode.l10n.t('Splits into a list of tokens (Groovy)'),
      doc: vscode.l10n.t('Splits the string on the supplied delimiters and returns a `List<String>`.'),
      returnType: 'java.util.List',
      insertText: 'tokenize(",")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    }
  ],
  'java.math.BigDecimal': [
    {
      name: 'round',
      kind: vscode.CompletionItemKind.Method,
      signature: 'round(int): BigDecimal',
      description: vscode.l10n.t('Rounds to N decimal places (Groovy)'),
      doc: vscode.l10n.t('Rounds the `BigDecimal` to the given number of decimal places.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'round(2)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'plus',
      kind: vscode.CompletionItemKind.Method,
      signature: 'plus(Number): BigDecimal',
      description: 'Soma (Groovy +)',
      doc: vscode.l10n.t('Adds another number to this `BigDecimal`.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'plus(0)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'minus',
      kind: vscode.CompletionItemKind.Method,
      signature: 'minus(Number): BigDecimal',
      description: 'Subtrai (Groovy -)',
      doc: vscode.l10n.t('Subtracts another number from this `BigDecimal`.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'minus(0)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'div',
      kind: vscode.CompletionItemKind.Method,
      signature: 'div(Number): BigDecimal',
      description: 'Divide (Groovy /)',
      doc: vscode.l10n.t('Divides this `BigDecimal` by another number.'),
      returnType: 'java.math.BigDecimal',
      insertText: 'div(1)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    }
  ],
  'java.util.Date': [
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'format(String): String',
      description: vscode.l10n.t('Formats a date with a pattern (Groovy GDK)'),
      doc: vscode.l10n.t('Formats this `Date` with the supplied `SimpleDateFormat` pattern (e.g. `"dd/MM/yyyy"`).'),
      returnType: 'java.lang.String',
      insertText: 'format("dd/MM/yyyy")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'clearTime',
      kind: vscode.CompletionItemKind.Method,
      signature: 'clearTime(): Date',
      description: vscode.l10n.t('Clears the time of day (Groovy)'),
      doc: vscode.l10n.t('Sets the hour, minute, second, and millisecond of this date to zero.'),
      returnType: 'java.util.Date',
      insertText: 'clearTime()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'plus',
      kind: vscode.CompletionItemKind.Method,
      signature: 'plus(int): Date',
      description: vscode.l10n.t('Adds days to a date (Groovy +)'),
      doc: vscode.l10n.t('Returns a new `Date` with the given number of days added.'),
      returnType: 'java.util.Date',
      insertText: 'plus(1)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'minus',
      kind: vscode.CompletionItemKind.Method,
      signature: 'minus(int): Date',
      description: vscode.l10n.t('Subtracts days from a date (Groovy -)'),
      doc: vscode.l10n.t('Returns a new `Date` with the given number of days subtracted.'),
      returnType: 'java.util.Date',
      insertText: 'minus(1)',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    }
  ],
  'java.util.Collection': [
    {
      name: 'size',
      kind: vscode.CompletionItemKind.Method,
      signature: 'size(): int',
      description: vscode.l10n.t('Number of elements'),
      doc: vscode.l10n.t('Returns the number of elements in this collection.'),
      returnType: 'java.lang.Integer',
      insertText: 'size()',
      category: 'java'
    },
    {
      name: 'isEmpty',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isEmpty(): boolean',
      description: 'Verifica se vazia',
      doc: vscode.l10n.t('Returns `true` if this collection has no elements.'),
      returnType: 'java.lang.Boolean',
      insertText: 'isEmpty()',
      category: 'java'
    },
    {
      name: 'contains',
      kind: vscode.CompletionItemKind.Method,
      signature: 'contains(Object): boolean',
      description: vscode.l10n.t('Contains element'),
      doc: vscode.l10n.t('Returns `true` if this collection contains the specified element.'),
      returnType: 'java.lang.Boolean',
      insertText: 'contains()',
      category: 'java'
    },
    {
      name: 'join',
      kind: vscode.CompletionItemKind.Method,
      signature: 'join(String): String',
      description: vscode.l10n.t('Joins items with a separator (Groovy)'),
      doc: vscode.l10n.t('Joins all collection elements into one `String` using the supplied separator.'),
      returnType: 'java.lang.String',
      insertText: 'join(", ")',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'first',
      kind: vscode.CompletionItemKind.Method,
      signature: 'first(): Object',
      description: vscode.l10n.t('First element (Groovy)'),
      doc: vscode.l10n.t('Returns the first element of the collection.'),
      returnType: 'java.lang.Object',
      insertText: 'first()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'last',
      kind: vscode.CompletionItemKind.Method,
      signature: 'last(): Object',
      description: vscode.l10n.t('Last element (Groovy)'),
      doc: vscode.l10n.t('Returns the last element of the collection.'),
      returnType: 'java.lang.Object',
      insertText: 'last()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'unique',
      kind: vscode.CompletionItemKind.Method,
      signature: 'unique(): Collection',
      description: 'Remove duplicados (Groovy)',
      doc: vscode.l10n.t('Returns the collection without duplicate elements.'),
      returnType: 'java.util.List',
      insertText: 'unique()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    },
    {
      name: 'sort',
      kind: vscode.CompletionItemKind.Method,
      signature: 'sort(): List',
      description: vscode.l10n.t('Sorts elements (Groovy)'),
      doc: vscode.l10n.t('Returns a sorted copy of the collection elements.'),
      returnType: 'java.util.List',
      insertText: 'sort()',
      isGroovyOnly: true,
      category: 'groovy-gdk'
    }
  ]
};

/**
 * Funções nativas (Built-in Functions) de expressões JasperReports.
 */
export const JASPER_BUILTIN_FUNCTIONS: GroovyMember[] = [
  {
    name: 'IF',
    kind: vscode.CompletionItemKind.Function,
    signature: 'IF(boolean cond, Object seVerdadeiro, Object seFalso): Object',
    description: vscode.l10n.t('JasperReports ternary conditional'),
    doc: vscode.l10n.t('Returns `seVerdadeiro` if the condition is `true`. Otherwise returns `seFalso`.'),
    returnType: 'java.lang.Object',
    insertText: 'IF($F{COND}, "SIM", "NÃO")',
    category: 'jasper-builtin'
  },
  {
    name: 'CONCATENATE',
    kind: vscode.CompletionItemKind.Function,
    signature: 'CONCATENATE(String... textos): String',
    description: vscode.l10n.t('Concatenates multiple strings'),
    doc: vscode.l10n.t('Joins multiple strings into one with null handling.'),
    returnType: 'java.lang.String',
    insertText: 'CONCATENATE($F{CAMPO1}, " - ", $F{CAMPO2})',
    category: 'jasper-builtin'
  },
  {
    name: 'NVL',
    kind: vscode.CompletionItemKind.Function,
    signature: 'NVL(Object valor, Object padrao): Object',
    description: vscode.l10n.t('Returns the default value when null'),
    doc: vscode.l10n.t('Returns `padrao` if `valor` is `null`. Otherwise returns `valor`.'),
    returnType: 'java.lang.Object',
    insertText: 'NVL($F{CAMPO}, "")',
    category: 'jasper-builtin'
  },
  {
    name: 'ISNULL',
    kind: vscode.CompletionItemKind.Function,
    signature: 'ISNULL(Object valor): Boolean',
    description: vscode.l10n.t('Checks whether the object is null'),
    doc: vscode.l10n.t('Returns `true` if the argument is `null`.'),
    returnType: 'java.lang.Boolean',
    insertText: 'ISNULL($F{CAMPO})',
    category: 'jasper-builtin'
  },
  {
    name: 'UPPER',
    kind: vscode.CompletionItemKind.Function,
    signature: 'UPPER(String texto): String',
    description: vscode.l10n.t('Converts text to uppercase'),
    doc: vscode.l10n.t('Converts every character in the supplied string to uppercase.'),
    returnType: 'java.lang.String',
    insertText: 'UPPER($F{CAMPO})',
    category: 'jasper-builtin'
  },
  {
    name: 'LOWER',
    kind: vscode.CompletionItemKind.Function,
    signature: 'LOWER(String texto): String',
    description: vscode.l10n.t('Converts text to lowercase'),
    doc: vscode.l10n.t('Converts every character in the supplied string to lowercase.'),
    returnType: 'java.lang.String',
    insertText: 'LOWER($F{CAMPO})',
    category: 'jasper-builtin'
  },
  {
    name: 'TRIM',
    kind: vscode.CompletionItemKind.Function,
    signature: 'TRIM(String texto): String',
    description: vscode.l10n.t('Trims leading and trailing spaces'),
    doc: vscode.l10n.t('Removes whitespace from the start and end of the string.'),
    returnType: 'java.lang.String',
    insertText: 'TRIM($F{CAMPO})',
    category: 'jasper-builtin'
  },
  {
    name: 'DATEFORMAT',
    kind: vscode.CompletionItemKind.Function,
    signature: 'DATEFORMAT(Date data, String padrao): String',
    description: vscode.l10n.t('Formats a date with a SimpleDateFormat pattern'),
    doc: vscode.l10n.t('Formats a `Date` with the supplied pattern (e.g. `"dd/MM/yyyy"`).'),
    returnType: 'java.lang.String',
    insertText: 'DATEFORMAT($F{DATA}, "dd/MM/yyyy")',
    category: 'jasper-builtin'
  },
  {
    name: 'NOW',
    kind: vscode.CompletionItemKind.Function,
    signature: 'NOW(): Date',
    description: vscode.l10n.t('Current date and time'),
    doc: vscode.l10n.t('Returns a `java.util.Date` representing the current instant.'),
    returnType: 'java.util.Date',
    insertText: 'NOW()',
    category: 'jasper-builtin'
  },
  {
    name: 'TODAY',
    kind: vscode.CompletionItemKind.Function,
    signature: 'TODAY(): Date',
    description: vscode.l10n.t('Today\'s date'),
    doc: vscode.l10n.t('Returns the current date.'),
    returnType: 'java.util.Date',
    insertText: 'TODAY()',
    category: 'jasper-builtin'
  },
  {
    name: 'ABS',
    kind: vscode.CompletionItemKind.Function,
    signature: 'ABS(Number numero): Number',
    description: vscode.l10n.t('Absolute value'),
    doc: vscode.l10n.t('Returns the absolute (unsigned) value of the supplied number.'),
    returnType: 'java.math.BigDecimal',
    insertText: 'ABS($F{VALOR})',
    category: 'jasper-builtin'
  },
  {
    name: 'ROUND',
    kind: vscode.CompletionItemKind.Function,
    signature: 'ROUND(Number numero, int casas): BigDecimal',
    description: vscode.l10n.t('Rounds a number'),
    doc: vscode.l10n.t('Rounds the number to the specified number of decimal places.'),
    returnType: 'java.math.BigDecimal',
    insertText: 'ROUND($F{VALOR}, 2)',
    category: 'jasper-builtin'
  }
];

/**
 * Classes estáticas extras além de JAVA_STATIC_MEMBERS.
 */
export const EXTRA_STATIC_MEMBERS: Record<string, GroovyMember[]> = {
  SimpleDateFormat: [
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'new SimpleDateFormat(String).format(Date): String',
      description: vscode.l10n.t('Formats a Date as a String'),
      doc: vscode.l10n.t('Creates a date formatter and converts a `Date` to a `String`.'),
      returnType: 'java.lang.String',
      insertText: 'format($F{DATA})',
      category: 'static'
    }
  ],
  DecimalFormat: [
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'new DecimalFormat(String).format(Number): String',
      description: vscode.l10n.t('Formats a Number or BigDecimal as a String'),
      doc: vscode.l10n.t('Formats a number with the supplied pattern (e.g. `"#,##0.00"`).'),
      returnType: 'java.lang.String',
      insertText: 'format($F{VALOR})',
      category: 'static'
    }
  ],
  Objects: [
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object, Object): boolean',
      description: vscode.l10n.t('Null-safe equality'),
      doc: vscode.l10n.t('Returns `true` if the arguments are equal. Otherwise returns `false`.'),
      returnType: 'java.lang.Boolean',
      insertText: 'equals(a, b)',
      category: 'static'
    },
    {
      name: 'nonNull',
      kind: vscode.CompletionItemKind.Method,
      signature: 'nonNull(Object): boolean',
      description: vscode.l10n.t('Checks whether the reference is non-null'),
      doc: vscode.l10n.t('Returns `true` if the supplied reference is non-null.'),
      returnType: 'java.lang.Boolean',
      insertText: 'nonNull(obj)',
      category: 'static'
    },
    {
      name: 'isNull',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isNull(Object): boolean',
      description: vscode.l10n.t('Checks whether the reference is null'),
      doc: vscode.l10n.t('Returns `true` if the supplied reference is `null`.'),
      returnType: 'java.lang.Boolean',
      insertText: 'isNull(obj)',
      category: 'static'
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(Object, String nullDefault): String',
      description: vscode.l10n.t('toString with a fallback for null'),
      doc: vscode.l10n.t('Returns the first argument\'s `toString` value, or `nullDefault` if it is `null`.'),
      returnType: 'java.lang.String',
      insertText: 'toString(obj, "")',
      category: 'static'
    }
  ]
};

/**
 * Normaliza nomes curtos de classes Java para FQCN (ex: `String` -> `java.lang.String`, `BigDecimal` -> `java.math.BigDecimal`).
 */
export function normalizeJavaTypeName(rawType?: string | null): string {
  if (!rawType) {
    return 'java.lang.Object';
  }
  const trimmed = rawType.trim();
  const shortMap: Record<string, string> = {
    String: 'java.lang.String',
    string: 'java.lang.String',
    Integer: 'java.lang.Integer',
    int: 'java.lang.Integer',
    Long: 'java.lang.Long',
    long: 'java.lang.Long',
    Double: 'java.lang.Double',
    double: 'java.lang.Double',
    Float: 'java.lang.Float',
    float: 'java.lang.Float',
    Short: 'java.lang.Integer',
    short: 'java.lang.Integer',
    Byte: 'java.lang.Integer',
    byte: 'java.lang.Integer',
    Number: 'java.lang.Number',
    BigDecimal: 'java.math.BigDecimal',
    BigInteger: 'java.math.BigDecimal',
    Boolean: 'java.lang.Boolean',
    boolean: 'java.lang.Boolean',
    Date: 'java.util.Date',
    Timestamp: 'java.sql.Timestamp',
    LocalDate: 'java.sql.Date',
    LocalDateTime: 'java.sql.Timestamp',
    Object: 'java.lang.Object',
    List: 'java.util.Collection',
    ArrayList: 'java.util.Collection',
    Set: 'java.util.Collection',
    Collection: 'java.util.Collection',
    Iterable: 'java.util.Collection',
    'java.util.List': 'java.util.Collection',
    'java.util.ArrayList': 'java.util.Collection',
    'java.util.Set': 'java.util.Collection'
  };

  return shortMap[trimmed] || trimmed;
}

/**
 * Infere o tipo de retorno Java a partir da assinatura de um membro (`signature: "multiply(BigDecimal): BigDecimal"`).
 */
export function extractReturnTypeFromSignature(signature: string): string {
  const colonIdx = signature.lastIndexOf(':');
  if (colonIdx < 0) {
    return 'java.lang.Object';
  }
  const rawReturn = signature.slice(colonIdx + 1).trim();
  if (rawReturn.endsWith('[]') || rawReturn.startsWith('List') || rawReturn.startsWith('Collection')) {
    return 'java.util.Collection';
  }
  return normalizeJavaTypeName(rawReturn);
}

/**
 * Retorna todos os membros de instância (Java Standard Library + Groovy GDK quando aplicável) para um tipo.
 */
export function getCombinedMembersForType(
  rawType: string,
  language: 'groovy' | 'java' = 'groovy'
): GroovyMember[] {
  const normalized = normalizeJavaTypeName(rawType);
  const baseJava = JAVA_STANDARD_LIBRARY[normalized] || [];
  const objectJava = normalized !== 'java.lang.Object' ? JAVA_STANDARD_LIBRARY['java.lang.Object'] || [] : [];

  const javaMembers: GroovyMember[] = [...baseJava, ...objectJava].map((m) => ({
    ...m,
    returnType: extractReturnTypeFromSignature(m.signature),
    insertText: m.signature.includes('()') ? `${m.name}()` : m.name,
    isGroovyOnly: false,
    category: 'java'
  }));

  if (language === 'java') {
    return deduplicateMembers(javaMembers);
  }

  const gdkSpecific = GROOVY_GDK_METHODS[normalized] || [];
  const gdkDateExtra =
    normalized === 'java.sql.Timestamp' || normalized === 'java.sql.Date'
      ? GROOVY_GDK_METHODS['java.util.Date'] || []
      : [];
  const gdkNumberExtra =
    normalized === 'java.lang.Integer' ||
    normalized === 'java.lang.Long' ||
    normalized === 'java.lang.Double' ||
    normalized === 'java.lang.Float' ||
    normalized === 'java.lang.Number'
      ? GROOVY_GDK_METHODS['java.math.BigDecimal'] || []
      : [];
  const gdkObject = GROOVY_GDK_METHODS['java.lang.Object'] || [];

  return deduplicateMembers([
    ...javaMembers,
    ...gdkSpecific,
    ...gdkDateExtra,
    ...gdkNumberExtra,
    ...gdkObject
  ]);
}

function deduplicateMembers(members: GroovyMember[]): GroovyMember[] {
  const seen = new Set<string>();
  const result: GroovyMember[] = [];
  for (const m of members) {
    const key = `${m.name}::${m.signature}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(m);
    }
  }
  return result;
}

/**
 * Retorna membros estáticos para uma classe (ex: `Boolean`, `Integer`, `BigDecimal`, `DateUtils`, `JRExtendedUtils`, `Math`, `Objects`).
 */
export function getCombinedStaticMembers(className: string): GroovyMember[] {
  const cleanName = className.replace(/^java\.(?:lang|math|util|text)\./, '');
  const base = JAVA_STATIC_MEMBERS[cleanName] || [];
  const extra = EXTRA_STATIC_MEMBERS[cleanName] || [];

  return [
    ...base.map((m) => ({
      ...m,
      returnType: extractReturnTypeFromSignature(m.signature),
      insertText: m.kind === vscode.CompletionItemKind.Constant ? m.name : `${m.name}()`,
      category: 'static' as const
    })),
    ...extra
  ];
}

/**
 * Lista todas as classes estáticas suportadas no autocomplete.
 */
export function getStaticClassNames(): string[] {
  const names = new Set<string>([
    ...Object.keys(JAVA_STATIC_MEMBERS),
    ...Object.keys(EXTRA_STATIC_MEMBERS)
  ]);
  return Array.from(names);
}

/**
 * Infere o tipo de retorno de uma chamada de método sobre um tipo receptor conhecido.
 */
export function inferMethodReturnType(
  receiverType: string,
  methodName: string,
  language: 'groovy' | 'java' = 'groovy'
): string | null {
  const members = getCombinedMembersForType(receiverType, language);
  const found = members.find((m) => m.name === methodName);
  if (found) {
    return found.returnType || extractReturnTypeFromSignature(found.signature);
  }
  return null;
}

/**
 * Retorna os snippets de expressão com sugestões contextuais opcionais baseadas nos campos do relatório.
 */
export function getContextualSnippets(
  _metadata?: JrxmlMetadata,
  _fields?: JrxmlField[]
): ExpressionSnippetDefinition[] {
  return EXPRESSION_SNIPPETS.map((s) => ({ ...s }));
}
