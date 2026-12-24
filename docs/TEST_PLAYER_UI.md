# Test Player UI

Notes on how the test player's End Test flow and main UI pieces behave, and why. Read this
before changing `Player.vue`'s end-test logic, the question palette, or global styles.

## End Test flow

```
End Test click ─▶ Player.requestEndTest()
                    ├─ form ──────────────▶ endTest()   (child keeps the two-click toast)
                    └─ assessment / OMR ──▶ EndTestSummaryModal
                                              ├─ No  ─▶ close, back to the same question
                                              └─ Yes ─▶ endTest()

Countdown hits 0 ─▶ end-test-by-time ─▶ Player.endTestByTime() ─▶ endTest()   (no summary)
Heartbeat / resume sees time_remaining == 0 ────────────────────▶ endTest()
```

- **Why a modal on every click:** the old toast gate set a flag that was never reset, so
  only the first End Test click in a session was ever confirmed.
- **Time-up submits immediately**, as before. Routing it through the summary let students
  keep working after time ran out.
- **`endTest()` ignores calls while one is in flight.** Countdown, heartbeat and "Yes" can
  fire together; a second call could hit a 409 and show a false connection error.
- **The summary closes from a watcher on `hasQuizEnded`**, so every end path (Yes,
  time-up, heartbeat, 409 "already ended", survey redirect) closes it.
- **Stacking:** header `z-20` < palette and footer `z-50` < summary `z-[60]` < toasts.
  Children close the palette before emitting `end-test`.

### Summary counts (`computeEndTestBuckets` in `Utilities.ts`)
- Assessment: answered, not answered, marked for review, not visited, plus the total.
  Not answered is derived so the buckets always sum to the total.
- OMR: total, answered, not answered only, with not answered = total − answered. OMR leaves
  untouched questions `visited=false`, so the generic formula would hide them.
- "Answered & marked for review" is not shown: marking for review clears the answer.
- "Choose N of M" quizzes keep M as the total (it matches the palette) and add
  "You can attempt up to N questions."
- Homework has no header, so no End Test button and no summary; it ends itself after the
  last question. Forms are unchanged.
  Single-page homework (`singlePageMode=true`) has a Submit button with the same two-click
  toast as forms.

## Header, context strip and question meta
- **Header** (`Header.vue`, assessment and OMR): one fixed row, `h-[52px]` on phones and
  `lg:h-[60px]`, everything on the right: timer, End Test ("See Results" after the test),
  then ☰ (palette). ☰ is hidden when the palette is docked (>= 1280px).
  Everything below is offset by that height: `mt-[52px] lg:mt-[60px]` on the question body
  or, when docked, on the strip above it (`QuestionModal.vue`), the OMR content
  (`SinglePageModal.vue`), and `top-[52px] lg:top-[60px]` on the palette drawer and its
  backdrop. Change them together.
- **Header colour:** light grey (`bg-gray-100`), the same as the footer.
- **Timer:** a white box (`bg-white`, thin border); soft red (`bg-red-100 text-red-700`) under the
  warning limit (3 minutes). `tabular-nums` so the digits don't jitter.
- **Context strip:** test name (ellipsis) + `ID: …` (never truncated) at the top of the
  question area. It scrolls with the question, so the header stays one row. Assessment:
  in `Body.vue`, except with the palette docked, where `QuestionModal` draws it (`InfoBar`)
  full width above the question and palette and it doesn't scroll; OMR: `InfoBar` at the
  top of the page; homework / forms: `InfoBar` as the top bar (they have no header, hence
  no palette).
- **Question width:** the question content (below the strip) is capped so lines stay
  readable: `max-w-4xl` and centred (like OMR) below 1280px; beside the docked palette it
  starts at the left under the strip and may grow to `max-w-6xl`, so no space is wasted.
- **Question card:** from 640px the question sits in a white card on the light-grey
  (`gray-100`) page, like the docked palette. Phones get no card (plain white, as before):
  a card around the already-bordered options was too many borders on a small screen. Beside the docked palette the card itself fills the space up to
  the palette (a constant 16px gap at every width) and only its content is capped; capping
  the card made the gap grow on wide windows.
- **Question meta** (`Body.vue`), as in NTA's practice app:
  `Q.1 · Physics` (number bold, section black), and below it the type ("Single Choice",
  small and grey) followed by **one status chip**. (The chip used to sit at the right end of
  the first line, where it floated on wide screens.) Forms show their section the same way but no
  type line; homework shows "Total Questions: N" on the right instead of a chip.
- **Same numbering in every mode:** "Q.1" (main's style, without main's trailing colon) in
  the one-question view, single-page / form cards and OMR rows. Single-page cards also show
  the type below the number (not on forms). Type names come from `questionTypeLabelFor()`
  in `Utilities.ts`, shared by `Body.vue` and `SinglePageItem.vue`. Tests read
  `question-index-type`, `question-number`, `question-subject-section`, `question-type`.
- **Status chip:** small and tinted, hidden in review mode and while an answer is saving.
  One chip is enough because marked and answered never overlap: marking clears the answer,
  and saving an answer clears the mark (both already on `main`).
- **Scrollbars:** `Body.vue` has a global `::-webkit-scrollbar` rule (6px, grey). The
  question area (`.question-scroll`) overrides it with a thin light-grey bar, and the palette
  (`.palette-scroll`) with a thin orange one, so the two bars beside each other stay light.
- Avoid Tailwind's `truncate` class in these components: an unscoped `<style>` in
  `QuestionModal.vue` / `SinglePageModal.vue` overrides `.truncate` app-wide with a
  `max-width` of 10em / 16em. Use `overflow-hidden text-ellipsis whitespace-nowrap`.

## Footer
- One very light grey bar (`bg-gray-100`, `Footer.vue`) with main's three groups spread
  across the **whole page** (under the docked palette too): ‹ › on the left, Clear + Review
  in the middle, Save & Next (or Submit) on the right as the solid green action.
- ‹ and › are main's separate, icon-only buttons: white with a grey chevron in tests, yellow
  in homework / forms. In review mode they move to the two ends of the bar.
- Previous is disabled on the first question and **Next is shown disabled on the last**
  (not hidden), so nothing shifts.
- **Labels never wrap** (`whitespace-nowrap`). Below 640px: "Review >"; below 360px "Review"
  and "Save ›". The ‹ › buttons are narrower below 420px (`px-2.5`, main had `px-4`): at 360px
  the row fits with ~4px to spare, so check 360px after any footer change.
- **While saving**, the spinner lies over the (transparent) "Save & Next" label instead of beside
  it, so the button keeps its width. Beside it, the row overflowed at 360px. Check the saving
  state too after a footer change.
- From 640px: "Mark For Review & Next"; Save & Next gets `min-w-[10rem]` from 768px (at 640px
  the row overflowed). The label switch uses
  `matchMedia("(max-width: 639px)")` to match the `sm:` classes.

## Question palette
- **Placement** (`QuestionModal.vue`, assessment): from 1280px (`matchMedia("(min-width:
  1280px)")`) the palette is **docked** on the right as a 400px card (6 tiles a row), always open, between
  the full-width strip and footer. Below 1280px it is a **drawer** from the right, opened by
  ☰, with a dimmed backdrop; picking a question or End Test closes it. Narrowing past
  1280px closes it so the drawer doesn't pop up on its own. OMR's palette is always the
  drawer (`SinglePageModal.vue`).
- **The docked palette is rendered beside `Body`, not inside it:** `Body` re-renders on
  every question change (`reRenderKey`), which would reset the palette's scroll and tab.
- **Docked panel:** the legend is pinned to the bottom (`sticky bottom-0 z-10`; without the
  z-index the positioned tiles paint over it), and the instructions use `compact` sizing
  (`InstructionPage.vue`), because their `sm:`/`md:`/`bp-420:` sizes follow the window, not
  the 400px panel.
- **The palette follows the current question:** it scrolls just enough to show the current tile
  above the pinned legend (`showCurrentTile()` in `QuestionPalette.vue`), on a question change,
  when the drawer opens and when coming back from Instructions. A visible tile never moves.
- One card per section (name, instructions, tiles).
- One 44px tile per question with the number inside, filled by status. The current
  question has an outline ring and `aria-current="true"` (E2E tests check that).
- Each tile also has a screen-reader status label, so read the number from
  `[data-test="index"]`, not the tile's full text.
- Review mode adds a corner badge (correct / wrong / skipped / partial) so results are not
  shown by colour alone.
- Palette colours: green = answered, red = visited but not answered, grey = not visited,
  purple = marked for review. The instructions legend must use the same mapping.

## Toasts
- **Guidance toasts** (marked for review, last question, time left, max questions) go through
  `showGuidanceToast()` in `GuidanceToasts.ts`, with an id. The same id replaces the toast on
  screen, so the max-questions warning doesn't stack as the student moves between questions.
- Opening the End Test summary closes them (`dismissGuidanceToasts()`), because toasts sit above
  the modal. **Error toasts stay**: a student must see "Answer for Q.5 not saved".

## Global style gotchas
- **Tailwind screens must be listed in ascending order** in `tailwind.config.js`.
  Otherwise a smaller breakpoint's rules are emitted later and win (e.g. `sm:` overrode
  `lg:` on every screen ≥ 640px).
- **`src/index.css` sets `table-layout: fixed` on every table**, giving all columns equal
  width. Add `table-auto` when columns should size to their content (the scorecard's
  section table does).
- **`isScreenPortrait()` reads the device screen, not the window.** Prefer width-based
  Tailwind classes for layout; a laptop with a narrow window still counts as landscape.

## Quiz data
- `time_limit.max` is in **seconds**. The instructions table shows it as minutes plus
  leftover seconds ("3 minutes 20 seconds"), never a fraction.

## Option buttons
- Selected radios / checkboxes use the theme orange: `accent-primary` (#F78000) in the
  one-question view (`Body.vue`), `accent-color: #F78000` inline in single-page / OMR
  (`SinglePageItem.vue`, from main). jsdom drops the inline property, so unit tests check the
  class.
