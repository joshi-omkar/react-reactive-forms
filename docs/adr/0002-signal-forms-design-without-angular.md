# Follow the design of Angular signal forms without using Angular's package

A form is plain data plus rules, with state such as valid and dirty derived from them, following the design of Angular signal forms. This replaces the earlier tree of `FormControl`, `FormGroup` and `FormArray` objects, whose hand-written change propagation caused most of the bugs found in the December 2026 architecture review. It also suits React better: fields are typed, and array rows need no factory function.

We wrote our own implementation because `@angular/forms` cannot reasonably be used in a React library.

## Considered options

- **Use `@angular/forms/signals` directly.** Rejected after testing 22.3.4. `form()` threw without an injector, and again with a hand-built injector, and worked only inside a full Angular application. A minimal esbuild bundle was about 153 KB gzipped (without Angular's own build optimisations), and its peer dependencies are pinned to exact Angular versions.
- **Keep the control classes.** Rejected because arrays would need a function to build rows, and nested field names would be unchecked strings.
- **Keep the control classes, with signals inside.** Rejected because callers would keep both of those limitations.

## Consequences

- Core depends on `@preact/signals-core`. It is never exposed to callers, so it can be replaced.
- Angular users will recognise the ideas, but the interface is not compatible with Angular's.
