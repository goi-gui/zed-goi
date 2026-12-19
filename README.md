# goi for Zed

Syntax highlighting, bracket matching, indentation, an element outline and a
language server for `.goi` design files.

Using VS Code or VSCodium? Install the [goi extension](https://marketplace.visualstudio.com/items?itemName=ksckaan1.goi).

## What it gives you

| Feature | Source |
|---|---|
| Highlighting, with Go injected into `setup` blocks | `languages/goi/highlights.scm`, `languages/goi/injections.scm` |
| Bracket matching (and rainbow brackets) | `languages/goi/brackets.scm` |
| Indent after `{` | `languages/goi/indents.scm` |
| Outline panel (Window › Column › Card › …) | `languages/goi/outline.scm` |
| Language name, `.goi` suffix, `//` comments | `languages/goi/config.toml` |
| Diagnostics, completion, hover, go-to-definition, find references, rename, document highlight | `cmd/goipls` |
| Setup names, store access and Go completion/type errors inside `setup` and inline handlers, with navigation from design uses | `cmd/goipls` |
| `parent` hover and definition, `nil` and parent-chain highlighting | `cmd/goipls` + `languages/goi/highlights.scm` |
| Element state reads (`parent.state.hover`, `id.state.focus`) | `cmd/goipls` + `languages/goi/highlights.scm` |
| `focusable` on any element, group focus with `parent.state.focus` | `cmd/goipls` |
| Import links that open the fragment | `cmd/goipls` document links |
| Icon name completion (Material Symbols) | `cmd/goipls` + `internal/text` |
| `app.` / `window.` / `router.` / `store.App.` / `props.` completion | `cmd/goipls` |
| Router action completion and hover (`router.push`, `router.replaceAll`, `router.back`, …) | `cmd/goipls` + `languages/goi/highlights.scm` |
| Auto-import a sibling fragment and path completion (`goi://` and relative) | `cmd/goipls` completion + quick fix |
| Wrap the component at the caret in a new one | `cmd/goipls` code action |
| Window chrome docs (`barIcons`, `disableResize`, `fullscreen`, size limits) | `cmd/goipls` |
| `.goi` file icon | `icons/` + `icon_themes/goi.json` |

An import may name its alias first (`import Sidebar "./Sidebar.goi"`) or leave
it to the file (`import "goi://ui/Sidebar.goi"`), element
names read as types, property names as fields, and value identifiers as
constants when they are enum words or colour roles (`filled`, `theme.primary`,
`dark_mode`). A bare name in a string property is a setup or loop variable, not
text: write the string in quotes (`text: "Kaan"`), and `F12` jumps to the
variable. `parent.state.hover` reads another element's interaction state as a
bool, and `focusable: true` puts any element in the Tab order so its children
can follow `parent.state.focus`. A `store` block reads as named fields:
`OnOpen func(id string)` as a function, `Count int` as a field with a type, and
an event property (`onClick: store.Auth.OnOpen(row.ID)`) as a handler call. Row
types declared with `type Name struct` read as types too, and a fragment's
`props { Title string }` block reads as its inputs. `if`, `else`, `for`,
`range`, `switch`, `case`, `default`, `continue` and `break` are keywords; `nil`
is the null literal that clears an inherited side or a size, and `parent` in a
value is the enclosing element, shown as a namespace step. `router` is the
window's navigation handle: `router.push("/users")`, `router.replaceAll("/")`
and the other Router actions complete and hover in setup functions and inline
handlers, while `router.back` can be passed as a handler directly. `formatf`,
`t`, `tn`, `tg`, `formatNumber`, `formatPercent`, `formatCurrency`,
`formatDate`, `len`, `cap`, `min` and `max` are builtins; `in`/`out` take an
enter/exit effect (`fade`, `fly`, `scale`, `slide`, `blur`) and `spring` is
accepted as a transition or effect easing. A `!"…"!` block string is one token,
so the document inside it is never read as code; a list (`[12, 18, 9]`), a
`responsive { … }`, `state { … }` or `conditional { … }` block and a `rotate:`
angle with its unit (`45deg`, `z 90deg`) each read as their own form. Current
elements include `Router`/`Route`, `DrawerWrapper` with `$leading`/`$trailing`
slots, and the newer input, container, navigation, media and chart components;
the language server validates and completes their properties from the same
schema the runtime uses.

Hover explains a `parent` step too, `F12` lands on the element or the property
it reads, and an id can be found, renamed or highlighted across the open file.
An import path is a document link.

The language server is the same parser and schema the runtime uses, so a design
that draws also type-checks: diagnostics land on the property they blame, even
when it lives in an imported fragment. Completion knows the element you are
inside, the values a property accepts, the theme's colour roles and the `id`s the
file declares. A colour position accepts the Material roles plus any name the app
defines at runtime with `ui.SetCustomColor` (`color: myBrand`), so hover says
which of the two a word is instead of calling an unknown one an error. Hover on a
`Window` property explains the native window too: the size limits, and what
`disableResize` and `fullscreen` do at runtime. An `icon`/`trailingIcon`/`iconOn`/`iconOff` value completes to the
names the embedded Material Symbols font actually has, read out of the woff, so
the list cannot drift from what draws. `store.` and `props.` complete the
declarations the file makes with their Go type, a declaration's type position
completes Go's primitives and the declared types, an event property offers the
handler calls it can use, a value position offers the Go builtins (`formatf`,
`t`, `tn`, `tg`, `formatNumber`, `formatPercent`, `formatCurrency`, `formatDate`,
`len`, `cap`, `min`, `max`), and `textDocument/formatting` lets Zed format on
save with the same rules as `goifmt`. Inside a
fragment instance — `Counter { … }` — it reads the imported file and completes
the props that fragment declares, the root properties the instance can override
and the slots it fills. Typing an expression offers the file's ids; after
`panel.` the element's properties complete. Hover explains a declaration, a shape
field, a loop variable and a fragment, and `Ctrl`-click on an `import` path, its
alias or an id jumps to its declaration.

Fragment auto-import: completion at an element position offers the `.goi` files
under the project's `assets` directory that are not imported yet, and accepting
one writes the element plus an unnamed `import "goi://dir/Name.goi"`. The
unknown-element diagnostic has the same quick fix. Quoted import paths and
`src:` values complete too: `goi://` paths from the assets root, relative
imports from the document's directory and relative `src` paths from the project
directory.

**Wrap with component** (code-action menu) wraps the component at the caret or
under the selection in a new one and indents its body. Nothing is written at the
name: the caret waits there, so typing `Row` or `Card` names the wrapper.
Selecting several components wraps the run together. A client without snippet
edits gets a literal `Column` instead. The window itself is not offered.

## File icon

Zed draws file icons from icon themes, so the logo ships as a one-icon theme that
inherits every other icon from Zed's default. Select it once in `settings.json`:

```json
{
  "icon_theme": "Goi"
}
```

## Language server

The server is a Go binary, so it is not bundled with the extension. Install it
once and keep it on `PATH`:

```sh
goi setup
```

`goi setup` installs `goipls`, `goifmt` and the `goi` CLI together. If only the
server is wanted:

```sh
go install github.com/goi-gui/goi/cmd/goipls@latest
```

`goipls` is the same parser and schema the runtime uses, so diagnostics,
completion, hover, formatting and navigation follow the current language. The
module is public, so no `GOPRIVATE` or credentials are needed.

If Zed shows "goipls not found on PATH" in the language server menu, that
command has not run or its directory is not on `PATH`. Restart the server from
that menu after reinstalling.

`goipls` speaks Language Server Protocol over stdio, so any editor that can start
a stdio server can use it.

## Layout

```
├── extension.toml           # extension manifest: grammar + language server
├── src/lib.rs               # starts goipls from PATH; no other commands
├── languages/goi/           # language config and tree-sitter queries
├── icons/goi.svg            # file icon for .goi
├── icon_themes/goi.json     # registers that icon for the "goi" suffix
└── tree-sitter-goi/         # the grammar (grammar.js + generated src/parser.c)
```

The server itself is `cmd/goipls` in
[goi-gui/goi](https://github.com/goi-gui/goi) (transport and features live in
`internal/lsp`).

## Install locally

```sh
./install.sh
```

Then restart Zed. The status bar of a `.goi` file should read **Goi**.

The script compiles the grammar and the extension wasm itself and drops the
result into Zed's `extensions/installed/goi`. It exists because
`zed: install dev extension` currently fails here with
`compiling grammar 'goi'`: Zed asks clang for the deprecated `wasm32-wasi`
triple while its bundled wasi-sdk only ships `wasm32-wasip1`. The script also
creates the `wasm32-wasi` sysroot symlinks that fix that mismatch, so a later
`install dev extension` may work too.

Override the paths if yours differ:

```sh
WASI_SDK_PATH=/path/to/wasi-sdk ZED_EXTENSIONS=~/.local/share/zed/extensions ./install.sh
```

Re-run the script after editing `languages/goi/*.scm`, `grammar.js` or
`src/lib.rs`.

## Regenerating the grammar

The parser is checked in, so a fresh clone needs no Node. After editing
`grammar.js`:

```sh
cd tree-sitter-goi
npm install                     # provides the tree-sitter CLI
npx tree-sitter generate --abi 14   # 14, not 15: Zed's runtime accepts up to 14
npx tree-sitter test                # corpus in test/corpus/
npx tree-sitter parse <goi-repo>/examples/*/*.goi   # every design must parse with no ERROR
```

`--abi 14` matters: generating with the CLI default (15) makes Zed fail the
install with `compiling grammar 'goi'`.

## Publishing

Bump `version` in `Cargo.toml` and both `version` fields in `extension.toml` to
the goi release the extension follows (it tracks the goi version, like the VS
Code extension) in the same commit as the extension change. Commit the updated
grammar and queries, then pin `grammars.goi.rev` in `extension.toml` to the
commit that contains `tree-sitter-goi` (the current repository URL is already
the published one). Push a `vX.Y.Z` tag to run the `Publish` workflow: it
builds and tests the extension, then opens or updates the registry PR against
`zed-industries/extensions` from the `ksckaan1/extensions` fork. The workflow
needs a `ZED_REGISTRY_TOKEN` repository secret with write access to that fork
(and permission to open PRs upstream). Follow Zed's extension publishing steps
from that commit.

## Keeping it in sync with the language

The grammar mirrors `../docs/src/content/docs/syntax.md`. If you add a literal form, an operator or
a declaration, update `grammar.js`, regenerate, and add a case to
`test/corpus/basic.txt` so the next change cannot silently break highlighting.
