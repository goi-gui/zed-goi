/**
 * Tree-sitter grammar for goi design files (.goi).
 *
 * The language is markup, not a script: elements hold properties, values are
 * literals or small expressions, and behaviour lives in Go. Newlines are not
 * tokens, so a member is a property when its identifier is followed by `:` and
 * a child element when it is followed by `{`.
 */
// commaSep1 joins one or more rules with commas, the way a case list reads.
function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)));
}

module.exports = grammar({
  name: 'goi',

  extras: $ => [/\s/, $.comment],

  word: $ => $.identifier,

  // A shadow colour is a role name, and role names start lowercase while element
  // names start uppercase, which is what keeps `shadow: 2 2` on one line from
  // reading the next element's name as a colour.
  //
  // A layer with two numbers could still take the next number as its blur, so
  // the ambiguity between blur, spread and the end of the layer is declared and
  // left to the GLR parser.
  conflicts: $ => [[$.shadow_layer], [$.primary, $.percentage]],

  rules: {
    source_file: $ => seq(
      repeat(choice(
        $.import_statement,
        $.props_block,
        $.store_block,
        $.type_block,
        $.setup_block,
      )),
      optional(field('root', $.element)),
    ),

    // store Auth { Username string, OnOpen func(id string) }
    store_block: $ => seq(
      'store',
      field('name', $.identifier),
      '{',
      repeat($._decl),
      '}',
    ),

    // type Ticket struct { Title string }
    type_block: $ => seq(
      'type',
      field('name', $.identifier),
      'struct',
      '{',
      repeat($._decl),
      '}',
    ),

    // props { Title string, Rows []ticket }
    props_block: $ => seq(
      'props',
      '{',
      repeat($._decl),
      '}',
    ),

    _decl: $ => $.declaration,

    // Name Type — Go's field syntax, no colon.
    declaration: $ => seq(
      field('name', $.identifier),
      field('type', $.type),
      optional(choice(',', ';')),
    ),

    type: $ => choice(
      $.func_type,
      $.slice_type,
      $.map_type,
      $.type_name,
    ),

    type_name: $ => $.identifier,

    slice_type: $ => seq('[', ']', $.type),

    map_type: $ => seq('map', '[', field('key', $.type_name), ']', $.type),

    // func(id string, count uint)
    func_type: $ => seq(
      'func',
      '(',
      optional(seq(
        $.func_parameter,
        repeat(seq(',', $.func_parameter)),
        optional(','),
      )),
      ')',
    ),

    func_parameter: $ => seq(
      field('name', $.identifier),
      field('type', $.type),
    ),

    // func(value string) { store.Auth.save(value) } — an inline handler.
    // The signature is .goi, the body is Go source kept balanced like setup.
    func_literal: $ => seq(
      'func',
      '(',
      optional(seq(
        $.func_parameter,
        repeat(seq(',', $.func_parameter)),
        optional(','),
      )),
      ')',
      optional(field('result', $.type)),
      '{',
      optional(field('body', $.go_content)),
      '}',
    ),

    // setup { var name = "Kaan"; func greet() string { ... } }
    // The body is Go source. It is parsed as balanced text here; the editor
    // injects the Go grammar over `go_content` for highlighting.
    setup_block: $ => seq(
      'setup',
      '{',
      optional(field('body', $.go_content)),
      '}',
    ),

    go_content: $ => repeat1(choice(
      $.go_brace,
      $.go_string,
      $.go_raw_string,
      $.go_rune,
      $.go_line_comment,
      $.go_block_comment,
      $.go_token,
    )),

    go_brace: $ => seq('{', optional($.go_content), '}'),

    go_string: _ => token(prec(2, /"(?:[^"\\\n]|\\.)*"/)),
    go_raw_string: _ => token(prec(2, /`[^`]*`/)),
    go_rune: _ => token(prec(2, /'(?:[^'\\\n]|\\.)*'/)),
    go_line_comment: _ => token(prec(3, /\/\/[^\n]*/)),
    go_block_comment: _ => token(prec(3, /\/\*[^*]*\*+([^/*][^*]*\*+)*\//)),
    // Everything else in the body, including operators, identifiers and the
    // slash of a division. Braces, quotes and backticks are handled above.
    go_token: _ => token(prec(-1, /[^{}"'`]+/)),

    // setup { var name = "Kaan"; func greet() string { ... } }
    // The body is Go source. The grammar keeps it balanced; injections.scm
    // asks Zed's Go grammar to highlight the body.
    setup_block: $ => seq(
      'setup',
      '{',
      optional(field('body', $.go_content)),
      '}',
    ),

    go_content: $ => repeat1(choice(
      $.go_brace,
      $.go_string,
      $.go_raw_string,
      $.go_rune,
      $.go_line_comment,
      $.go_block_comment,
      $.go_token,
    )),

    go_brace: $ => seq('{', optional($.go_content), '}'),

    go_string: _ => token(prec(2, /"(?:[^"\\\n]|\\.)*"/)),
    go_raw_string: _ => token(prec(2, /`[^`]*`/)),
    go_rune: _ => token(prec(2, /'(?:[^'\\\n]|\\.)*'/)),
    go_line_comment: _ => token(prec(3, /\/\/[^\n]*/)),
    go_block_comment: _ => token(prec(3, /\/\*[^*]*\*+([^/*][^*]*\*+)*\//)),
    // Everything else, including operators and the slash of a division.
    // Braces, quotes and backticks are handled above.
    go_token: _ => token(prec(-1, /[^{}"'`]+/)),

    // import "./Sidebar.goi"
    // import Sidebar "./Sidebar.goi" — the alias first, as in Go; it may also
    // be left out, and the path's base name becomes the element name.
    import_statement: $ => seq(
      'import',
      optional(field('alias', $.identifier)),
      field('path', $.string),
      optional(';'),
    ),

    // Column { ... }
    element: $ => seq(
      field('name', alias($.identifier, $.element_name)),
      '{',
      repeat($._member),
      '}',
    ),

    _member: $ => choice(
      $.property,
      $.element,
      $.if_block,
      $.for_block,
      $.switch_block,
      $.continue_statement,
      $.break_statement,
      $.slot,
    ),

    // if cond { … } else if cond { … } else { … }
    if_block: $ => seq(
      'if',
      field('condition', $.value),
      field('body', $.block_body),
      repeat(seq('else', 'if', field('condition', $.value), field('body', $.block_body))),
      optional(seq('else', field('body', $.block_body))),
    ),

    // for i, row := range store.Auth.rows { … }
    for_block: $ => seq(
      'for',
      optional(seq(
        field('key', $.identifier),
        optional(seq(',', field('value', $.identifier))),
        ':=',
      )),
      'range',
      field('range', $.value),
      field('body', $.block_body),
    ),

    // continue and break are statements, not braced blocks.
    continue_statement: $ => seq('continue', optional(';')),

    break_statement: $ => seq('break', optional(';')),

    // switch store.Auth.job { case "swe", "eee": … default: … }
    switch_block: $ => seq(
      'switch',
      field('subject', $.value),
      '{',
      repeat(choice($.case_clause, $.default_clause)),
      '}',
    ),

    // case "swe", "eee": — the arm's members follow, not its own braces.
    case_clause: $ => seq(
      'case',
      commaSep1(field('value', $.value)),
      ':',
      repeat($._member),
    ),

    default_clause: $ => seq('default', ':', repeat($._member)),

    // A shadow offset: a number, or a minus sign and a number.
    shadow_number: $ => token(prec(1, /-?[0-9]+(\.[0-9]+)?/)),

    // A shadow colour: a CSS name, or a colour variable with its namespace,
    // `theme.primary` or `customColor.brand`.
    shadow_color: $ => token(prec(1, /[a-z][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?/)),

    block_body: $ => seq('{', repeat($._member), '}'),

    // $children — where an instance's children go. A named slot such as
    // `$actions { ... }` is the same marker with a body.
    slot: $ => seq(
      '$',
      field('name', $.identifier),
      optional(seq('{', repeat($._member), '}')),
    ),

    // $actions inside len($actions): a slot read as a value.
    slot_ref: $ => seq(
      '$',
      field('name', $.identifier),
    ),

    // spacing: 8, and shadow: 2 2 5 #ff0000 inset. Only the name `shadow` takes
    // the shadow literal, which is what keeps `width: 8` a plain number; the
    // same holds for a decoration's juxtaposed keywords.
    property: $ => choice(
      seq(
        field('name', $.effect_property_name),
        ':',
        field('effect', $.effect),
        optional(';'),
      ),
      seq(
        field('name', $.shadow_name),
        ':',
        field('shadow', $.shadow),
        optional(';'),
      ),
      seq(
        field('name', alias('decoration', $.decoration_name)),
        ':',
        field('decoration', choice(prec(2, $.decoration), $.value)),
        optional(';'),
      ),
      seq(
        field('name', alias('rotate', $.rotate_name)),
        ':',
        field('rotate', $.rotate),
        optional(';'),
      ),
      seq(
        field('name', alias('transition', $.transition_name)),
        ':',
        field('transition', $.transition),
        optional(';'),
      ),
      seq(
        field('name', $.scale_name),
        ':',
        field('scale', $.scale),
        optional(';'),
      ),
      seq(
        field('name', $.theme_transition_name),
        ':',
        field('theme_transition', $.theme_transition),
        optional(';'),
      ),
      seq(
        field('name', $.identifier),
        ':',
        field('value', $.value),
        optional(';'),
      ),
    ),

    effect_property_name: _ => choice('in', 'out'),

    shadow_name: _ => token(prec(2, choice('shadow', 'subtitleShadow'))),

    scale_name: _ => token(prec(2, 'scale')),

    // scale: none, 2, 50%, 2 0.5, 200% 50% 200%
    scale: $ => choice(
      'none',
      $.scale_value,
      seq($.scale_value, $.scale_value),
      seq($.scale_value, $.scale_value, $.scale_value),
    ),

    scale_value: $ => choice($.percentage, $.number),

    transition_name: _ => token(prec(2, 'transition')),

    theme_transition_name: _ => token(prec(2, 'themeTransition')),

    // themeTransition: none, crossfade 500ms, wipe 500ms
    theme_transition: $ => choice('none', seq(choice('crossfade', 'wipe'), $.duration)),

    // width 500ms ease-out 100ms, height 500ms
    transition: $ => choice('none', commaSep1($.transition_entry)),

    transition_entry: $ => seq(
      field('property', alias($.identifier, $.transition_property)),
      field('duration', $.duration),
      optional(field('timing', $.timing_function)),
      optional(field('delay', $.delay)),
    ),

    timing_function: _ => choice('linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'spring'),

    delay: $ => seq(optional('-'), $.duration),

    duration: _ => token(prec(1, /[0-9]+(\.[0-9]+)?(ms|s)/)),

    // decoration: underline overline — one or more keywords, `none` alone.
    decoration_name: _ => token(prec(2, 'decoration')),

    decoration: $ => seq($.decoration_keyword, repeat($.decoration_keyword)),

    decoration_keyword: _ => prec(2, choice('none', 'underline', 'overline', 'line-through')),

    rotate_name: _ => token(prec(2, 'rotate')),

    // rotate: none, 45deg, z 90deg, 1 1 1 90deg — CSS form, degrees or another
    // unit. A turn about a non-z axis is stored but not drawn, which is why the
    // grammar accepts the three-number vector form.
    rotate: $ => choice(
      'none',
      $.angle,
      seq(choice('x', 'y', 'z'), $.angle),
      seq($.number, $.number, $.number, $.angle),
    ),

    angle: _ => token(prec(1, /-?[0-9]+(\.[0-9]+)?(deg|rad|turn|grad)/)),

    // A CSS-style shadow list: one or more layers, comma separated; none
    // removes it.
    shadow: $ => choice('none', seq($.shadow_layer, repeat(seq(',', $.shadow_layer)))),

    // x y [blur [spread]] [color] [inset]. An offset may be negative, written
    // the way CSS writes it.
    shadow_layer: $ => seq(
      field('x', $.shadow_number),
      field('y', $.shadow_number),
      optional(field('blur', $.shadow_number)),
      optional(field('spread', $.shadow_number)),
      optional(field('color', choice($.color, $.shadow_color))),
      optional('inset'),
    ),

    // Values are one expression grammar, so `text: hello` and
    // `width: side.width / 2` are both plain values.
    // A value is an expression; the conditional is optional, which is what
    // makes `text: hello` a plain value and `a ? b : c` a conditional.
    value: $ => prec.right(seq(
      field('condition', $.or_expression),
      optional(seq(
        alias('?', $.conditional_question),
        field('then', $.value),
        alias(':', $.conditional_colon),
        field('else', $.value),
      )),
    )),

    or_expression: $ => prec.left(seq(
      $.and_expression,
      repeat(seq('||', $.and_expression)),
    )),

    and_expression: $ => prec.left(seq(
      $.equality_expression,
      repeat(seq('&&', $.equality_expression)),
    )),

    equality_expression: $ => prec.left(seq(
      $.comparison_expression,
      repeat(seq(choice('==', '!='), $.comparison_expression)),
    )),

    comparison_expression: $ => prec.left(seq(
      $.sum_expression,
      repeat(seq(choice('<', '<=', '>', '>='), $.sum_expression)),
    )),

    sum_expression: $ => prec.left(seq(
      $.term_expression,
      repeat(seq(choice('+', '-'), $.term_expression)),
    )),

    term_expression: $ => prec.left(seq(
      $.unary_expression,
      repeat(seq(choice('*', '/', '%'), $.unary_expression)),
    )),

    unary_expression: $ => choice(
      prec(2, seq(choice('!', '-'), $.unary_expression)),
      $.primary,
    ),

    primary: $ => choice(
      $.block_string,
      $.string,
      $.gradient,
      $.list,
      $.modifier,
      $.func_literal,
      $.builtin_call,
      $.setup_call,
      $.percentage,
      $.duration,
      $.number,
      $.boolean,
      $.null,
      $.color,
      $.handler_call,
      $.reference,
      $.slot_ref,
      alias($.contextual_keyword, $.identifier),
      $.identifier,
      $.map,
      $.parenthesized_expression,
    ),

    parenthesized_expression: $ => seq('(', $.value, ')'),

    // 50% and 50 % are both percentages; a % with a following value is the
    // modulo operator. The conflict with primary lets the parser take the
    // reading that continues.
    percentage: $ => seq($.number, alias('%', $.percent_sign)),

    // greet(name), reset() — a bare call to a setup function.
    setup_call: $ => prec(2, seq(
      field('name', $.identifier),
      '(',
      optional(seq(
        $.value,
        repeat(seq(',', $.value)),
        optional(','),
      )),
      ')',
    )),

    // formatf("%d items", count), len(rows), min(a, b) — a builtin call.
    builtin_call: $ => seq(
      field('name', alias(choice(
        'formatf', 't', 'tn', 'tg',
        'formatNumber', 'formatPercent', 'formatCurrency', 'formatDate',
        'len', 'cap', 'min', 'max',
      ), $.builtin_name)),
      '(',
      optional(seq(
        $.value,
        repeat(seq(',', $.value)),
        optional(','),
      )),
      ')',
    ),

    // store.Auth.onOpen(post.id), the value of an event property.
    handler_call: $ => prec(2, seq(
      field('function', $.reference),
      '(',
      optional(seq(
        $.value,
        repeat(seq(',', $.value)),
        optional(','),
      )),
      ')',
    )),

    // side.width, app.dark, parent.parent.width, store.Auth.device.Name
    reference: $ => prec(1, seq(
      field('object', $.identifier),
      repeat1(seq('.', field('member', $.identifier))),
    )),

    // fade { delay: 200ms duration: 200ms }, fly { x: 100 y: 100 } — the
    // enter/exit effect value of `in` and `out`.
    effect: $ => choice(
      'none',
      seq(
        field('kind', alias($.identifier, $.effect_kind)),
        '{',
        repeat($.effect_entry),
        '}',
      ),
    ),

    effect_entry: $ => seq(
      field('name', $.identifier),
      ':',
      field('value', $.value),
      optional(','),
    ),

    // { base: 16, md: 24 }
    map: $ => seq(
      '{',
      optional(seq(
        $.map_entry,
        repeat(seq(optional(','), $.map_entry)),
        optional(','),
      )),
      '}',
    ),

    map_entry: $ => seq(
      field('name', $.identifier),
      ':',
      field('value', $.value),
    ),

    // linear-gradient(…), radial-gradient(…) — an unquoted gradient is a value,
    // not a call; the runtime keeps the whole text like a string. A nested
    // parenthesis is rare and is left to the error node rather than guessed.
    gradient: _ => token(seq(
      choice('linear-gradient', 'radial-gradient'),
      '(',
      /(?:[^()"\n]|\([^()"\n]*\))*/,
      ')',
    )),

    // !"…"! — a string that spans lines, written as one token so a newline and
    // a `#` inside it are text, not layout or a comment.
    block_string: $ => token(seq(
      '!"',
      repeat(choice(/[^"]/, seq('"', /[^!]/))),
      '"!',
    )),

    // [1, 2, 3], ["Jan", "Feb"] — a property whose value is a list.
    list: $ => seq(
      '[',
      optional(seq(
        $.value,
        repeat(seq(',', $.value)),
        optional(','),
      )),
      ']',
    ),

    // responsive { base: 8, md: 16 }, conditional { store.Auth.wide: 20 default: 10 }
    // and state { hover: #ff0000 }. Any entry value may be another modifier, so
    // the three forms nest.
    modifier: $ => choice(
      // The entries may be written one per line with no comma, which is how a
      // design writes them once there is more than one.
      seq(
        'responsive',
        '{',
        optional(seq(
          $.map_entry,
          repeat(seq(optional(','), $.map_entry)),
          optional(','),
        )),
        '}',
      ),
      seq(
        'state',
        '{',
        optional(seq(
          $.map_entry,
          repeat(seq(optional(','), $.map_entry)),
          optional(','),
        )),
        '}',
      ),
      seq(
        'conditional',
        '{',
        optional(seq(
          $.conditional_entry,
          repeat(seq(optional(','), $.conditional_entry)),
          optional(','),
        )),
        '}',
      ),
    ),

    // The condition leads: `store.Auth.wide: 20 default: 10`. A default entry has
    // no condition and is the fallback. A ternary in the condition would make
    // the entry's own colon ambiguous, so a condition is the logical and
    // comparison expression grammar, not the full ternary value.
    conditional_entry: $ => choice(
      seq(
        alias('default', $.default_key),
        ':',
        field('value', $.value),
      ),
      seq(
        field('condition', $.or_expression),
        ':',
        field('value', $.value),
      ),
    ),

    string: $ => seq(
      '"',
      repeat(choice(
        $._string_content,
        $.escape_sequence,
      )),
      '"',
    ),

    _string_content: _ => token.immediate(/[^"\\\n]+/),

    escape_sequence: _ => token.immediate(seq(
      '\\',
      choice(
        /["\\/bfnrt]/,
        /u\{[0-9a-fA-F]{1,6}\}/,
        /u[0-9a-fA-F]{4}/,
      ),
    )),

    number: _ => {
      const digits = /[0-9]+(_[0-9]+)*/;
      const fraction = seq('.', digits);
      return token(seq(digits, optional(fraction)));
    },

    boolean: _ => choice('true', 'false'),

    // `nil` clears an inherited side or a size. It is a word, not an identifier.
    null: _ => 'nil',

    // #rgb, #rrggbb, #rrggbbaa
    color: _ => token(seq(
      '#',
      choice(
        /[0-9a-fA-F]{8}/,
        /[0-9a-fA-F]{6}/,
        /[0-9a-fA-F]{3}/,
      ),
    )),

    // Words that also start a modifier or effect are still ordinary value
    // identifiers when they appear alone (`id: state`, `decoration: … : none`).
    contextual_keyword: _ => prec(1, choice('state', 'responsive', 'conditional', 'none')),

    identifier: _ => /[A-Za-z_][A-Za-z0-9_]*/,

    comment: _ => token(choice(
      seq('//', /[^\n]*/),
      seq('/*', /[^*]*\*+([^/*][^*]*\*+)*/, '/'),
    )),
  },
});
