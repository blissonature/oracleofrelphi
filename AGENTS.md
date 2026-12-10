# Oracle of Relphi repository instructions

## UI invariants

- [Checkbox convention](CHECKBOX_CONVENTION.md): plain native ordinary checkboxes, canonical compact neutral styling, no browser-blue accent, no text-field sizing on checkbox/radio inputs, no component-specific overrides. Fix conflicting selectors at their source. Desktop/mobile Chromium regression coverage is mandatory.
- [Canonical Copy glyph](COPY_BUTTON_CONVENTION.md): reuse the shared icon master; do not redraw it.

Do not introduce a new controller or runtime/CSS workaround for existing behavior. Preserve existing workflows and verify changes before requesting merge approval.
