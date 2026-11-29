# IronWill mobile design system

IronWill opens on Today. The first question the screen should answer is “What can I do next?” Give the next action the most space, keep progress nearby and group the remaining tasks by purpose.

| Screen | Visual priority |
| --- | --- |
| Today | Lead with the current goal and next action. Use smaller cards for energy, focus and recovery. |
| Coach | Keep the user's question and the coach's answer together. Give the send action the filled button. |
| Study | Group each deck or exercise in its own section. In a quiz, show one question at a time and reveal the answer on demand. |
| Profile | Lead with personal progress. Group achievements and trends below it. |

## Theme and layout

Use the palette from `createThemeTokens` in `lib/theme.ts`. The light theme uses a cool gray canvas and white cards. The dark theme uses a near-black canvas and charcoal cards. The user's accent marks the primary action, selected tab and progress. On solid accent fills, use `contrastText(accent)` for the text or icon.

Use the native system font so English, Russian and Armenian follow the device's font support and scaling. The shared sizes in `lib/designMetrics.ts` are in logical pixels.

| Element | Size or spacing |
| --- | --- |
| Card | 16 padding, 22 corner radius, 16 below |
| Section heading | 18, bold, 12 below |
| Body / input / caption | 15 / 16 / 12 |
| Button and input | Minimum height 48, radius 14 |
| Bottom tab | Icon above a localized label, minimum height 48 |

## Components

Import from `components/home/Shared.tsx`. Pass the screen's `styles` from `makeStyles`, keeping theme and accent selection in the screen owner.

| Component | When to use it |
| --- | --- |
| `Card` | Title and related content. The title is announced as a heading. |
| `Button` | Filled by default. Use `variant="secondary"` for an alternative such as Cancel. Use `disabled` while the action is unavailable. |
| `TextField` | A themed native text input. Supply a localized accessible label, value and change handler. |
| `Nav` | Bottom destination. Pass the original tab emoji (📅 Today, 💬 Coach, 🧠 Study, 🛡️ Profile), translated label and active state. The component also accepts an Ionicons name. The active tab has a filled background and announces its selected state. |

For a working example, open a task with quiz questions. Its first question opens from the task row. Reveal becomes available after entering an answer. Next clears the field, Finish shows completion, and Cancel returns to the task. The same quiz component can render its own launcher when mounted inline.
