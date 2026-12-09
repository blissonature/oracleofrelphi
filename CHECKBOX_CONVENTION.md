# Checkbox convention — mandatory across Oracle of Relphi

Ordinary checkboxes are native, square, compact, and neutral. The shared owner is the `input[type="checkbox"]` rule in `style.css`.

- Use the native checkbox and its associated accessible label. Keep the visible box 1rem × 1rem with the established neutral accent (#4e5955), zero padding, no stretching or shrinking, and no browser-default blue.
- Do not add a per-feature checkbox size, accent, custom tick, or replacement renderer. Existing intentional custom controls (e.g. established Sky Chart filter widgets) are not a license to introduce new deviations; any redesign of these requires approval.
- Text/number/search field sizing must target the appropriate input type or explicitly exclude checkboxes and radios. Never size all inputs in a container as text fields.
- Parent labels may arrange or enlarge the clickable area, but must not stretch the actual box or separate it from its label. Preserve checked, unchecked, disabled, indeterminate, keyboard, and focus behavior.
- Test real rendered checkboxes in Chromium, including desktop/mobile, checked/unchecked states, bulk selectors, and the Astrological Tarot custom question Edit checkbox. Do not mask a conflicting rule with an override; remove or narrow the offending selector.
- Preserve established radio, range, and specialized control behavior. No new visual exceptions without explicit approval.

Regression history: the Astrological custom question's generic input selector applied text-field width and height to the Edit checkbox. Fix the selector at its source, not with a checkbox-specific override.
