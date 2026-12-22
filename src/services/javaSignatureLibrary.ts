import * as vscode from 'vscode';

export interface JavaMember {
  name: string;
  kind: vscode.CompletionItemKind;
  signature: string;
  description: string;
  doc: string;
}

/**
 * Membros de instância por tipo Java completo (FQCN) para expressões JasperReports.
 */
export const JAVA_STANDARD_LIBRARY: Record<string, JavaMember[]> = {
  'java.lang.String': [
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: 'Compara strings',
      doc: vscode.l10n.t('Returns `true` if the argument is non-null and represents the same sequence of characters.')
    },
    {
      name: 'equalsIgnoreCase',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equalsIgnoreCase(String): boolean',
      description: 'Compara ignorando case',
      doc: vscode.l10n.t('Compares this `String` with another `String`, ignoring case.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Returns the string itself'),
      doc: vscode.l10n.t('Returns this `String` object.')
    },
    {
      name: 'toUpperCase',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toUpperCase(): String',
      description: vscode.l10n.t('Uppercase'),
      doc: vscode.l10n.t('Converts all characters in this `String` to uppercase.')
    },
    {
      name: 'toLowerCase',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toLowerCase(): String',
      description: vscode.l10n.t('Lowercase'),
      doc: vscode.l10n.t('Converts all characters in this `String` to lowercase.')
    },
    {
      name: 'trim',
      kind: vscode.CompletionItemKind.Method,
      signature: 'trim(): String',
      description: vscode.l10n.t('Trims leading and trailing whitespace'),
      doc: vscode.l10n.t('Returns a copy of the string with leading and trailing whitespace removed.')
    },
    {
      name: 'length',
      kind: vscode.CompletionItemKind.Property,
      signature: 'length(): int',
      description: vscode.l10n.t('String length'),
      doc: vscode.l10n.t('Returns the length (number of characters) of this string.')
    },
    {
      name: 'isEmpty',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isEmpty(): boolean',
      description: 'Verifica se vazia',
      doc: vscode.l10n.t('Returns `true` if and only if `length()` is `0`.')
    },
    {
      name: 'substring',
      kind: vscode.CompletionItemKind.Method,
      signature: 'substring(int, int): String',
      description: 'Substring',
      doc: vscode.l10n.t('Returns a new string that is a subsequence of this string.')
    },
    {
      name: 'indexOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'indexOf(String): int',
      description: vscode.l10n.t('Substring position'),
      doc: vscode.l10n.t('Returns the index of the first occurrence of the specified substring, or `-1`.')
    },
    {
      name: 'contains',
      kind: vscode.CompletionItemKind.Method,
      signature: 'contains(CharSequence): boolean',
      description: vscode.l10n.t('Contains substring'),
      doc: vscode.l10n.t('Returns `true` if this string contains the specified character sequence.')
    },
    {
      name: 'startsWith',
      kind: vscode.CompletionItemKind.Method,
      signature: 'startsWith(String): boolean',
      description: vscode.l10n.t('Starts with'),
      doc: vscode.l10n.t('Tests whether this string starts with the specified prefix.')
    },
    {
      name: 'endsWith',
      kind: vscode.CompletionItemKind.Method,
      signature: 'endsWith(String): boolean',
      description: vscode.l10n.t('Ends with'),
      doc: vscode.l10n.t('Tests whether this string ends with the specified suffix.')
    },
    {
      name: 'replace',
      kind: vscode.CompletionItemKind.Method,
      signature: 'replace(CharSequence, CharSequence): String',
      description: 'Substitui',
      doc: vscode.l10n.t('Replaces each occurrence of the target text with the replacement text.')
    },
    {
      name: 'replaceAll',
      kind: vscode.CompletionItemKind.Method,
      signature: 'replaceAll(String, String): String',
      description: vscode.l10n.t('Replaces using a regular expression'),
      doc: vscode.l10n.t('Replaces each substring that matches the supplied regular expression.')
    },
    {
      name: 'split',
      kind: vscode.CompletionItemKind.Method,
      signature: 'split(String): String[]',
      description: vscode.l10n.t('Splits using a regular expression'),
      doc: vscode.l10n.t('Splits this string around matches of the supplied regular expression.')
    },
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'format(String, Object...): String',
      description: vscode.l10n.t('Formats (printf)'),
      doc: vscode.l10n.t('Returns a formatted string using the supplied format string and arguments.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(Object): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns the `String` representation of the `Object` argument.')
    }
  ],
  'java.lang.Integer': [
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('Primitive int value'),
      doc: vscode.l10n.t('Returns the value of this `Integer` as a primitive `int`.')
    },
    {
      name: 'longValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'longValue(): long',
      description: vscode.l10n.t('Primitive long value'),
      doc: vscode.l10n.t('Returns the value of this `Integer` as a primitive `long`.')
    },
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('Primitive double value'),
      doc: vscode.l10n.t('Returns the value of this `Integer` as a primitive `double`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns a `String` representing the value of this `Integer`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Compares values'),
      doc: vscode.l10n.t('Compares this object with the specified object.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(Integer): int',
      description: vscode.l10n.t('Compares sort order'),
      doc: 'Compara dois objetos `Integer` numericamente.'
    }
  ],
  'java.lang.Long': [
    {
      name: 'longValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'longValue(): long',
      description: vscode.l10n.t('Primitive long value'),
      doc: vscode.l10n.t('Returns the value of this `Long` as a primitive `long`.')
    },
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('Primitive int value'),
      doc: vscode.l10n.t('Returns the value of this `Long` as a primitive `int`.')
    },
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('Primitive double value'),
      doc: vscode.l10n.t('Returns the value of this `Long` as a primitive `double`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns a `String` representing the value of this `Long`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Compares values'),
      doc: vscode.l10n.t('Compares this object with the specified object.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(Long): int',
      description: vscode.l10n.t('Compares sort order'),
      doc: 'Compara dois objetos `Long` numericamente.'
    }
  ],
  'java.lang.Double': [
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('Primitive double value'),
      doc: vscode.l10n.t('Returns the value of this `Double` as a primitive `double`.')
    },
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('Primitive int value'),
      doc: vscode.l10n.t('Returns the value of this `Double` as a primitive `int`.')
    },
    {
      name: 'longValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'longValue(): long',
      description: vscode.l10n.t('Primitive long value'),
      doc: vscode.l10n.t('Returns the value of this `Double` as a primitive `long`.')
    },
    {
      name: 'isNaN',
      kind: vscode.CompletionItemKind.Method,
      signature: 'isNaN(): boolean',
      description: vscode.l10n.t('Checks whether the value is NaN'),
      doc: vscode.l10n.t('Returns `true` if this `Double` is Not-a-Number (NaN).')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns a `String` representation of this `Double`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Compares values'),
      doc: vscode.l10n.t('Compares this object with the specified object.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(Double): int',
      description: vscode.l10n.t('Compares sort order'),
      doc: 'Compara dois objetos `Double` numericamente.'
    }
  ],
  'java.lang.Float': [
    {
      name: 'floatValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'floatValue(): float',
      description: vscode.l10n.t('Primitive float value'),
      doc: vscode.l10n.t('Returns the value of this `Float` as a primitive `float`.')
    },
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('Primitive double value'),
      doc: vscode.l10n.t('Returns the value of this `Float` as a primitive `double`.')
    },
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('Primitive int value'),
      doc: vscode.l10n.t('Returns the value of this `Float` as a primitive `int`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns a `String` representation of this `Float`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Compares values'),
      doc: vscode.l10n.t('Compares this object with the specified object.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(Float): int',
      description: vscode.l10n.t('Compares sort order'),
      doc: 'Compara dois objetos `Float` numericamente.'
    }
  ],
  'java.lang.Number': [
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('int value'),
      doc: vscode.l10n.t('Returns the value of the supplied number as an `int`.')
    },
    {
      name: 'longValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'longValue(): long',
      description: vscode.l10n.t('long value'),
      doc: vscode.l10n.t('Returns the value of the supplied number as a `long`.')
    },
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('double value'),
      doc: vscode.l10n.t('Returns the value of the supplied number as a `double`.')
    },
    {
      name: 'floatValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'floatValue(): float',
      description: vscode.l10n.t('float value'),
      doc: vscode.l10n.t('Returns the value of the supplied number as a `float`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('Converts to String'),
      doc: vscode.l10n.t('Returns the string representation of the number.')
    }
  ],
  'java.math.BigDecimal': [
    {
      name: 'add',
      kind: vscode.CompletionItemKind.Method,
      signature: 'add(BigDecimal): BigDecimal',
      description: 'Soma',
      doc: vscode.l10n.t('Returns a `BigDecimal` whose value is `(this + augend)`.')
    },
    {
      name: 'subtract',
      kind: vscode.CompletionItemKind.Method,
      signature: 'subtract(BigDecimal): BigDecimal',
      description: vscode.l10n.t('Subtraction'),
      doc: vscode.l10n.t('Returns a `BigDecimal` whose value is `(this - subtrahend)`.')
    },
    {
      name: 'multiply',
      kind: vscode.CompletionItemKind.Method,
      signature: 'multiply(BigDecimal): BigDecimal',
      description: vscode.l10n.t('Multiplication'),
      doc: vscode.l10n.t('Returns a `BigDecimal` whose value is `(this × multiplicand)`.')
    },
    {
      name: 'divide',
      kind: vscode.CompletionItemKind.Method,
      signature: 'divide(BigDecimal, RoundingMode): BigDecimal',
      description: vscode.l10n.t('Division with rounding'),
      doc: vscode.l10n.t('Returns a rounded `BigDecimal` with value `(this / divisor)`.')
    },
    {
      name: 'setScale',
      kind: vscode.CompletionItemKind.Method,
      signature: 'setScale(int, RoundingMode): BigDecimal',
      description: 'Define casas decimais',
      doc: vscode.l10n.t('Returns a `BigDecimal` with the specified scale using the supplied rounding mode.')
    },
    {
      name: 'abs',
      kind: vscode.CompletionItemKind.Method,
      signature: 'abs(): BigDecimal',
      description: vscode.l10n.t('Absolute value'),
      doc: vscode.l10n.t('Returns a `BigDecimal` whose value is the absolute value of this `BigDecimal`.')
    },
    {
      name: 'negate',
      kind: vscode.CompletionItemKind.Method,
      signature: 'negate(): BigDecimal',
      description: 'Inverte o sinal',
      doc: vscode.l10n.t('Returns a `BigDecimal` whose value is `(-this)`.')
    },
    {
      name: 'doubleValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'doubleValue(): double',
      description: vscode.l10n.t('Converts to double'),
      doc: vscode.l10n.t('Converts this `BigDecimal` to a `double`.')
    },
    {
      name: 'intValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'intValue(): int',
      description: vscode.l10n.t('Converts to int'),
      doc: vscode.l10n.t('Converts this `BigDecimal` to an `int`.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(BigDecimal): int',
      description: 'Compara',
      doc: vscode.l10n.t('Compares this `BigDecimal` with the specified `BigDecimal` (`-1`, `0`, or `1`).')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('To String'),
      doc: vscode.l10n.t('Returns the `String` representation of this `BigDecimal`.')
    }
  ],
  'java.util.Date': [
    {
      name: 'getTime',
      kind: vscode.CompletionItemKind.Method,
      signature: 'getTime(): long',
      description: 'Timestamp (ms)',
      doc: vscode.l10n.t('Returns milliseconds since January 1, 1970, 00:00:00 GMT.')
    },
    {
      name: 'before',
      kind: vscode.CompletionItemKind.Method,
      signature: 'before(Date): boolean',
      description: vscode.l10n.t('Is before?'),
      doc: vscode.l10n.t('Tests whether this date is strictly before the specified date.')
    },
    {
      name: 'after',
      kind: vscode.CompletionItemKind.Method,
      signature: 'after(Date): boolean',
      description: vscode.l10n.t('Is after?'),
      doc: vscode.l10n.t('Tests whether this date is strictly after the specified date.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: 'Compara datas',
      doc: vscode.l10n.t('Compares two dates for equality.')
    },
    {
      name: 'compareTo',
      kind: vscode.CompletionItemKind.Method,
      signature: 'compareTo(Date): int',
      description: vscode.l10n.t('Sort order'),
      doc: vscode.l10n.t('Compares two dates for sorting.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('String representation'),
      doc: vscode.l10n.t('Converts this `Date` to a `String`.')
    }
  ],
  'java.sql.Timestamp': [
    {
      name: 'getTime',
      kind: vscode.CompletionItemKind.Method,
      signature: 'getTime(): long',
      description: 'Timestamp (ms)',
      doc: vscode.l10n.t('Returns milliseconds since January 1, 1970, 00:00:00 GMT.')
    },
    {
      name: 'before',
      kind: vscode.CompletionItemKind.Method,
      signature: 'before(Timestamp): boolean',
      description: vscode.l10n.t('Is before?'),
      doc: vscode.l10n.t('Tests whether this `Timestamp` is before the supplied `Timestamp`.')
    },
    {
      name: 'after',
      kind: vscode.CompletionItemKind.Method,
      signature: 'after(Timestamp): boolean',
      description: vscode.l10n.t('Is after?'),
      doc: vscode.l10n.t('Tests whether this `Timestamp` is after the supplied `Timestamp`.')
    },
    {
      name: 'toLocalDateTime',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toLocalDateTime(): LocalDateTime',
      description: vscode.l10n.t('Converts to LocalDateTime'),
      doc: vscode.l10n.t('Converts this `Timestamp` to a `LocalDateTime`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: 'Compara timestamps',
      doc: vscode.l10n.t('Tests this `Timestamp` for equality with another object.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('JDBC timestamp format'),
      doc: vscode.l10n.t('Formats a timestamp in the JDBC escape format `yyyy-mm-dd hh:mm:ss.fffffffff`.')
    }
  ],
  'java.sql.Date': [
    {
      name: 'getTime',
      kind: vscode.CompletionItemKind.Method,
      signature: 'getTime(): long',
      description: 'Timestamp (ms)',
      doc: vscode.l10n.t('Returns milliseconds since January 1, 1970, 00:00:00 GMT.')
    },
    {
      name: 'before',
      kind: vscode.CompletionItemKind.Method,
      signature: 'before(Date): boolean',
      description: vscode.l10n.t('Is before?'),
      doc: vscode.l10n.t('Tests whether this date is before the specified date.')
    },
    {
      name: 'after',
      kind: vscode.CompletionItemKind.Method,
      signature: 'after(Date): boolean',
      description: vscode.l10n.t('Is after?'),
      doc: vscode.l10n.t('Tests whether this date is after the specified date.')
    },
    {
      name: 'toLocalDate',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toLocalDate(): LocalDate',
      description: vscode.l10n.t('Converts to LocalDate'),
      doc: vscode.l10n.t('Converts this `java.sql.Date` to a `LocalDate`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('yyyy-mm-dd format'),
      doc: vscode.l10n.t('Formats a date in the JDBC escape format `yyyy-mm-dd`.')
    }
  ],
  'java.lang.Boolean': [
    {
      name: 'booleanValue',
      kind: vscode.CompletionItemKind.Method,
      signature: 'booleanValue(): boolean',
      description: vscode.l10n.t('Primitive value'),
      doc: vscode.l10n.t('Returns the value of this `Boolean` as a primitive `boolean`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: 'String "true"/"false"',
      doc: vscode.l10n.t('Returns a `String` representing the value of this `Boolean`.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Equality'),
      doc: vscode.l10n.t('Returns `true` if the argument is non-null and is a `Boolean` with the same value.')
    }
  ],
  'java.lang.Object': [
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(): String',
      description: vscode.l10n.t('String representation'),
      doc: vscode.l10n.t('Returns a `String` representation of the object.')
    },
    {
      name: 'equals',
      kind: vscode.CompletionItemKind.Method,
      signature: 'equals(Object): boolean',
      description: vscode.l10n.t('Equality'),
      doc: vscode.l10n.t('Checks whether another object is equal to this one.')
    },
    {
      name: 'hashCode',
      kind: vscode.CompletionItemKind.Method,
      signature: 'hashCode(): int',
      description: 'Hash code',
      doc: vscode.l10n.t('Returns a hash code for the object.')
    },
    {
      name: 'getClass',
      kind: vscode.CompletionItemKind.Method,
      signature: 'getClass(): Class<?>',
      description: 'Runtime class',
      doc: vscode.l10n.t('Returns the runtime class of this `Object`.')
    }
  ]
};

/**
 * Membros estáticos de classes comuns e utilitários do JasperReports.
 */
export const JAVA_STATIC_MEMBERS: Record<string, JavaMember[]> = {
  Boolean: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(boolean): Boolean',
      description: 'Boxing',
      doc: vscode.l10n.t('Returns a `Boolean` representing the specified `boolean` value.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): Boolean',
      description: 'Parse "true"/"false"',
      doc: vscode.l10n.t('Returns a `Boolean` with value `true` if the string argument is non-null and equals `"true"`.')
    },
    {
      name: 'parseBoolean',
      kind: vscode.CompletionItemKind.Method,
      signature: 'parseBoolean(String): boolean',
      description: 'Parse primitivo',
      doc: vscode.l10n.t('Parses the string argument as a primitive `boolean`.')
    },
    {
      name: 'TRUE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'TRUE: Boolean',
      description: 'Constante true',
      doc: vscode.l10n.t('The `Boolean` object corresponding to primitive `true`.')
    },
    {
      name: 'FALSE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'FALSE: Boolean',
      description: 'Constante false',
      doc: vscode.l10n.t('The `Boolean` object corresponding to primitive `false`.')
    }
  ],
  Integer: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(int): Integer',
      description: 'Boxing',
      doc: vscode.l10n.t('Returns an `Integer` representing the specified `int` value.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): Integer',
      description: 'Parse int',
      doc: vscode.l10n.t('Returns an `Integer` containing the value of the supplied `String`.')
    },
    {
      name: 'parseInt',
      kind: vscode.CompletionItemKind.Method,
      signature: 'parseInt(String): int',
      description: 'Parse primitivo',
      doc: vscode.l10n.t('Parses the string argument as a signed decimal integer.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(int): String',
      description: vscode.l10n.t('Int to String'),
      doc: vscode.l10n.t('Returns a `String` representing the specified integer.')
    },
    {
      name: 'MAX_VALUE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'MAX_VALUE: int',
      description: '2^31-1',
      doc: vscode.l10n.t('The largest possible `int` value (2³¹-1).')
    },
    {
      name: 'MIN_VALUE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'MIN_VALUE: int',
      description: '-2^31',
      doc: vscode.l10n.t('The smallest possible `int` value (-2³¹).')
    }
  ],
  Long: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(long): Long',
      description: 'Boxing',
      doc: vscode.l10n.t('Returns a `Long` representing the specified `long` value.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): Long',
      description: 'Parse long',
      doc: vscode.l10n.t('Returns a `Long` containing the value parsed from the supplied `String`.')
    },
    {
      name: 'parseLong',
      kind: vscode.CompletionItemKind.Method,
      signature: 'parseLong(String): long',
      description: 'Parse primitivo',
      doc: vscode.l10n.t('Parses the string argument as a signed decimal `long`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(long): String',
      description: vscode.l10n.t('Long to String'),
      doc: vscode.l10n.t('Returns a `String` representing the specified `long`.')
    },
    {
      name: 'MAX_VALUE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'MAX_VALUE: long',
      description: '2^63-1',
      doc: vscode.l10n.t('The largest possible `long` value.')
    },
    {
      name: 'MIN_VALUE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'MIN_VALUE: long',
      description: '-2^63',
      doc: vscode.l10n.t('The smallest possible `long` value.')
    }
  ],
  Double: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(double): Double',
      description: 'Boxing',
      doc: vscode.l10n.t('Returns a `Double` representing the specified `double` value.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): Double',
      description: 'Parse double',
      doc: vscode.l10n.t('Returns a `Double` containing the `double` value represented by the string.')
    },
    {
      name: 'parseDouble',
      kind: vscode.CompletionItemKind.Method,
      signature: 'parseDouble(String): double',
      description: 'Parse primitivo',
      doc: vscode.l10n.t('Returns a new `double` initialized with the value represented by the `String`.')
    },
    {
      name: 'toString',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toString(double): String',
      description: vscode.l10n.t('Double to String'),
      doc: vscode.l10n.t('Returns a string representation of the `double` argument.')
    }
  ],
  Float: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(float): Float',
      description: 'Boxing',
      doc: vscode.l10n.t('Returns a `Float` representing the specified `float` value.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): Float',
      description: 'Parse float',
      doc: vscode.l10n.t('Returns a `Float` containing the `float` value represented by the string.')
    },
    {
      name: 'parseFloat',
      kind: vscode.CompletionItemKind.Method,
      signature: 'parseFloat(String): float',
      description: 'Parse primitivo',
      doc: vscode.l10n.t('Returns a new `float` initialized with the value represented by the `String`.')
    }
  ],
  BigDecimal: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(double): BigDecimal',
      description: vscode.l10n.t('Creates from a double'),
      doc: vscode.l10n.t('Converts a `double` to a `BigDecimal` using its canonical string representation.')
    },
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(String): BigDecimal',
      description: 'Parse String',
      doc: vscode.l10n.t('Converts a numeric value to `BigDecimal`.')
    },
    {
      name: 'ZERO',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'ZERO: BigDecimal',
      description: 'Constante 0',
      doc: vscode.l10n.t('The value 0 with a scale of 0.')
    },
    {
      name: 'ONE',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'ONE: BigDecimal',
      description: 'Constante 1',
      doc: vscode.l10n.t('The value 1 with a scale of 0.')
    },
    {
      name: 'TEN',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'TEN: BigDecimal',
      description: 'Constante 10',
      doc: vscode.l10n.t('The value 10 with a scale of 0.')
    },
    {
      name: 'ROUND_HALF_UP',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'ROUND_HALF_UP: RoundingMode',
      description: vscode.l10n.t('Standard rounding'),
      doc: vscode.l10n.t('Rounds to the nearest value and rounds up when both values are equidistant.')
    },
    {
      name: 'ROUND_HALF_EVEN',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'ROUND_HALF_EVEN: RoundingMode',
      description: vscode.l10n.t('Banker\'s rounding'),
      doc: vscode.l10n.t('Rounds to the nearest value and chooses the even neighbor when tied.')
    }
  ],
  String: [
    {
      name: 'valueOf',
      kind: vscode.CompletionItemKind.Method,
      signature: 'valueOf(Object): String',
      description: vscode.l10n.t('Converts any object to String'),
      doc: vscode.l10n.t('Returns the `String` representation of the `Object` argument.')
    },
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'format(String, Object...): String',
      description: 'Format estilo printf',
      doc: vscode.l10n.t('Returns a formatted string using the specified pattern and arguments.')
    },
    {
      name: 'join',
      kind: vscode.CompletionItemKind.Method,
      signature: 'join(CharSequence, Iterable): String',
      description: vscode.l10n.t('Joins with a delimiter'),
      doc: vscode.l10n.t('Returns a new `String` made of copies of the elements joined by the delimiter.')
    }
  ],
  Math: [
    {
      name: 'round',
      kind: vscode.CompletionItemKind.Method,
      signature: 'round(double): long',
      description: 'Arredonda',
      doc: vscode.l10n.t('Returns the closest `long` to the argument.')
    },
    {
      name: 'floor',
      kind: vscode.CompletionItemKind.Method,
      signature: 'floor(double): double',
      description: vscode.l10n.t('Floor'),
      doc: vscode.l10n.t('Returns the greatest value less than or equal to the argument.')
    },
    {
      name: 'ceil',
      kind: vscode.CompletionItemKind.Method,
      signature: 'ceil(double): double',
      description: 'Teto',
      doc: vscode.l10n.t('Returns the least value greater than or equal to the argument.')
    },
    {
      name: 'abs',
      kind: vscode.CompletionItemKind.Method,
      signature: 'abs(double): double',
      description: vscode.l10n.t('Absolute value'),
      doc: vscode.l10n.t('Returns the absolute value of a `double`.')
    },
    {
      name: 'max',
      kind: vscode.CompletionItemKind.Method,
      signature: 'max(double, double): double',
      description: vscode.l10n.t('Maximum'),
      doc: vscode.l10n.t('Returns the larger of two numeric values.')
    },
    {
      name: 'min',
      kind: vscode.CompletionItemKind.Method,
      signature: 'min(double, double): double',
      description: vscode.l10n.t('Minimum'),
      doc: vscode.l10n.t('Returns the smaller of two numeric values.')
    },
    {
      name: 'PI',
      kind: vscode.CompletionItemKind.Constant,
      signature: 'PI: double',
      description: '3.14159...',
      doc: vscode.l10n.t('The `double` closest to pi, the ratio of a circle\'s circumference to its diameter.')
    }
  ],
  DateUtils: [
    {
      name: 'addDays',
      kind: vscode.CompletionItemKind.Method,
      signature: 'addDays(Date, int): Date',
      description: vscode.l10n.t('Adds days'),
      doc: vscode.l10n.t('Adds days to a date and returns a new `Date`.')
    },
    {
      name: 'addMonths',
      kind: vscode.CompletionItemKind.Method,
      signature: 'addMonths(Date, int): Date',
      description: 'Adiciona meses',
      doc: vscode.l10n.t('Adds months to a date and returns a new `Date`.')
    },
    {
      name: 'addYears',
      kind: vscode.CompletionItemKind.Method,
      signature: 'addYears(Date, int): Date',
      description: 'Adiciona anos',
      doc: vscode.l10n.t('Adds years to a date and returns a new `Date`.')
    },
    {
      name: 'toDate',
      kind: vscode.CompletionItemKind.Method,
      signature: 'toDate(String, String): Date',
      description: vscode.l10n.t('Parses with a pattern'),
      doc: vscode.l10n.t('Converts a `String` to a `Date` using the supplied pattern (e.g. `"dd/MM/yyyy"`).')
    },
    {
      name: 'format',
      kind: vscode.CompletionItemKind.Method,
      signature: 'format(Date, String): String',
      description: vscode.l10n.t('Formats a date'),
      doc: vscode.l10n.t('Formats a `Date` as a `String` using the supplied pattern.')
    }
  ],
  JRExtendedUtils: [
    {
      name: 'formatCurrency',
      kind: vscode.CompletionItemKind.Method,
      signature: 'formatCurrency(Number, Locale): String',
      description: vscode.l10n.t('Formats currency'),
      doc: vscode.l10n.t('Formats a numeric value as currency for the specified `Locale`.')
    },
    {
      name: 'formatNumber',
      kind: vscode.CompletionItemKind.Method,
      signature: 'formatNumber(Number, String, Locale): String',
      description: vscode.l10n.t('Formats a number'),
      doc: vscode.l10n.t('Formats a numeric value using the supplied pattern and `Locale`.')
    }
  ]
};
