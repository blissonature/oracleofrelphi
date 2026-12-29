# Oracle of Relphi repository instructions

## UI invariants

- [Checkbox convention](CHECKBOX_CONVENTION.md): plain native ordinary checkboxes, canonical compact neutral styling, no browser-blue accent, no text-field sizing on checkbox/radio inputs, no component-specific overrides. Fix conflicting selectors at their source. Desktop/mobile Chromium regression coverage is mandatory.
- [Canonical Copy glyph](COPY_BUTTON_CONVENTION.md): reuse the shared icon master; do not redraw it.

Do not introduce a new controller or runtime/CSS workaround for existing behavior. Preserve existing workflows and verify changes before requesting merge approval.

## Sky Connector

Every tool that displays Sky Connector must mount the shared component in relphi-sky-connector-v1.js and load relphi-sky-connector-v1.css after the Relphi design system. Edit the shared stylesheet for visual changes. Hosts may position their outer slot only. Keep the picker, settings, and responsive behavior identical across tools. Run node tests/sky-connector-contract.mjs and verify both disclosures on desktop and mobile.
