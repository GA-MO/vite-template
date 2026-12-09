# 007. Base UI under our own components

Date: 2026-12-10. Status: accepted.

## Decision

Interactive parts that need focus management, positioning or ARIA wiring (select, dialog,
popover, field) are built on **Base UI 1.9** (`@base-ui/react`). Our components wrap it with a
config-prop API (`<Select label options value onValueChange error />`) and Tailwind tokens.
Callers never see a Base UI part.

- Not the shadcn CLI. Its Base UI registry is a good reference for markup and data attributes,
  but copying its files would bring its tokens and its compound API.
- No other UI kit. A component Base UI lacks gets its own library from ADR 008.

## Base UI or React Aria Components

Both are unstyled, accessible and maintained. Sizes are minified and gzipped with
`bun build --minify --target browser` and `gzip -9`, React external, on 2026-12-10.

| Measure                                  | Base UI 1.9.0                                    | React Aria Components 1.23.0                                                                             |
| ---------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Select + Dialog + Popover + Field        | 62.0 kB                                          | 55.5 kB (Select, Dialog, Modal, Popover, TextField, ListBox, Button)                                     |
| Date picker with a Buddhist Era calendar | none; react-day-picker: 23.3 kB                  | DatePicker + Calendar + `BuddhistCalendar`: 63.4 kB                                                      |
| Everything above together                | about 85 kB                                      | 86.8 kB                                                                                                  |
| Components                               | 37 documented components; no date or time        | 173 exported parts, including DatePicker, DateRangePicker, DateField, TimeField, Calendar, RangeCalendar |
| Styling hooks                            | `data-*` state attributes, `className` functions | `data-*` and render props                                                                                |
| Thai Buddhist calendar                   | no date components                               | yes, through `@internationalized/date`                                                                   |

Size is a wash. Base UI wins on the parts a product team writes every day: the API reads like
the platform (`render` prop, plain `className`), it ships Toast, Autocomplete, Combobox and Drawer,
and it is the default under shadcn, so examples and agent training data match. React Aria wins
on dates.

## Dates

Base UI has no date picker. The template's `DatePicker` puts **react-day-picker 10** with
**@daypicker/buddhist** (BE years, CE + 543) inside a Base UI Popover, styled with tokens.

React Aria's `DatePicker` with `BuddhistCalendar` is the fallback when a project needs typed date
segments (keyboard entry of day, month, year) rather than a calendar popover. Add
`react-aria-components` for that one component only, as AGENTS.md says.

## Accessibility checks with open popups

Base UI keeps focus inside an open popup with hidden focus guards: `<span aria-hidden="true"
tabindex="0" data-base-ui-focus-guard>`. axe reports them under `aria-hidden-focus`, although they
only move focus and are never announced. `.storybook/preview.tsx` narrows that one rule to skip
elements with `data-base-ui-focus-guard`; every other `aria-hidden` element is still checked. A
story that ends with a popup open (`DatePicker` `SelectedToday`) is what found the calendar popup
had no accessible name, so leaving popups open in a story is useful, not something to avoid.
