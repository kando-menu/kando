<!--
SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
SPDX-License-Identifier: CC-BY-4.0
-->

# Mouse shortcut design

This document records a proposed design and an initial feasibility estimate, not implemented or guaranteed platform support.
[Conditional shortcut bindings](conditional-shortcuts-plan.md) are a precursor and are planned separately before proceeding with mouse shortcuts.
They are implemented on Windows: the matching of menu conditions lives in its own module, and a shortcut manager only binds the keyboard shortcuts for which a menu could currently be opened.
The other platforms do not do this yet.

## Goals and scope

- Each menu has one shortcut, which may be a keyboard shortcut, a mouse shortcut, or a modifier-plus-mouse shortcut.
- Mouse shortcuts can activate on button press, hold, drag, or double press, with one activation gesture per shortcut.
- The main goal is direct marking: press, drag, and release can open a menu and select an item in one continuous interaction.
- A drag after activation can engage marking mode regardless of the activation gesture.
- Initial keyboard-and-mouse combinations use modifier keys only.
- Keyboard hold and double-press activation, left- and right-specific modifiers, arbitrary held keys combined with mouse buttons, and composed activation sequences are future possibilities.
- The initial implementation targets Windows and its standard left, right, middle, X1, and X2 buttons.
- Mouse shortcuts can open anchored menus, but anchored mode disables direct marking and the UI should explain this limitation.

## Platform feasibility

The following is an API-level estimate, not a result of end-to-end testing.
Every entry also requires proving that the original press, movement, and release can be delivered to marking mode.

| Trigger | Windows | macOS | Linux/X11 | Linux/Wayland |
| --- | --- | --- | --- | --- |
| Press | Plausible | Plausible with permissions | Plausible with a button grab | Compositor-specific |
| Hold | Plausible; replay needs testing | Plausible with permissions and replay testing | Plausible; replay needs testing | Compositor-specific |
| Drag | Plausible; replay needs testing | Plausible with permissions and replay testing | Plausible; replay needs testing | Compositor-specific |
| Modifier plus button | Plausible | Plausible with permissions | Plausible with a modifier-and-button grab | Some compositors expose bindings; handoff is unverified |
| Double press | Plausible; replay needs testing | Plausible with permissions and replay testing | Plausible; replay needs testing | Compositor-specific |

- Windows low-level mouse hooks can observe and suppress common mouse events, but replay, hook reliability, and gesture handoff require prototypes.
- macOS Quartz event taps can act as active filters, subject to permissions, restrictions, and device testing.
- X11 passive button grabs can conflict with existing grabs and require explicit event-routing or replay experiments.
- Wayland has no portable global mouse-input mechanism that Kando can assume, so any support must be evaluated per compositor and integration.
- Niri documents modifier-plus-mouse bindings, but this alone does not establish that Kando receives a complete marking gesture.
- The Global Shortcuts portal exposes activation and deactivation signals, while the associated shortcut specification describes keyboard shortcuts and does not provide a mouse-motion stream.

See the [platform references](#references) for the APIs behind this estimate.

## Gesture behavior

For unmatched gestures, preserve normal application input where the backend can do so reliably.
Recognition can delay normal clicks while Kando waits to distinguish them from a hold, drag, or double press.
An immediate press trigger deliberately consumes every matching press, so an ordinary click using that same combination cannot also pass through.

If a long-press candidate moves beyond the threshold before the hold time expires, cancel it and preserve the original drag where supported.
Use sensible timing and movement defaults, including system values where available, without initial user-facing threshold controls.

When the triggering button is released over the menu center without a marking gesture, honor `triggerCenterClickOnKeyRelease`.
If it is enabled, run the center-click workflow; otherwise, leave the menu open without a center selection.
The existing keyboard behavior should remain unchanged, and the setting's visible wording should cover mouse triggers as well.

Different menus may use different gestures on the same button and modifiers when their conditions select the applicable menu.
If multiple gestures match the current context, press takes precedence over all others.
Drag and hold are mutually exclusive; the exact state-machine behavior and remaining precedence involving double press still need specification.
Existing behavior for multiple menus sharing an identical shortcut and condition-based menu selection must be preserved.

## Shortcut editor

Keep the editable shortcut text field so expert users can modify and copy shortcuts directly.
The record button opens a small capture dialog instead of starting recording in the text field.

- Display recorded keys and buttons as pills.
- Allow the mouse-button pill to choose press, hold, drag, or double press.
- Offer a dedicated click zone for recording a mouse button and its held modifiers.
- Accept keyboard shortcuts in the dialog without recording clicks on its controls as shortcut input.
- Provide confirm and cancel actions, with cancel leaving the existing shortcut unchanged.
- Validate typed and recorded shortcuts consistently and explain unsupported combinations, permissions, conflicts, and inactive bindings.
- Preserve the operating-system-managed shortcut workflow where the backend requires it.

For illustration, `Ctrl+RButton:press` could become `Ctrl+RButton:hold` by changing the button pill.
The final syntax, names, and wording are not yet decided.
Other uses of the existing shortcut picker should not change unintentionally.

## Windows input design

A candidate is a `WH_MOUSE_LL` hook on a dedicated message-loop thread.
The hook can observe and suppress input, but it must make bounded, fast decisions and cannot wait for Electron to create or render the menu.
The native side must retain the original press position and ordered movement and release, including input received before the renderer is ready.
The renderer must be initialized with the triggering button held rather than assuming it will receive the original pointer-down event.

The original foreground context and pointer position should be used consistently for condition evaluation, menu selection, and positioning.
Conditions could be evaluated after provisional capture in shared TypeScript code, or through a synchronized native Windows snapshot.
Native filtering could avoid a JavaScript round trip for capture decisions, but its context must be current, its work bounded, and its condition and regex semantics consistent with existing behavior.
Moving keyboard bindings away from Electron or implementing condition matching in native code on other platforms is not yet decided.

### Input preservation and replay

The intended Windows compatibility standard is representative testing, not a claim of universal transparency.
Bindings or contexts known to prevent reliable unmatched-input preservation should remain inactive with an explanation, while documentation should acknowledge that some incompatible applications may not be detectable in advance.

- A hold or drag recognizer may need to withhold the initial press until the gesture is known.
- A double-press recognizer may need to withhold the first click until the second press arrives or the double-click interval expires.
- A cancelled hold that has become a drag needs the original press position and subsequent motion, not merely a click at the current pointer.
- If no menu matches the captured context, normal input should be preserved where possible.
- Replayed input must not recursively trigger Kando, and input from accessibility tools must not be indiscriminately discarded.

Windows `SendInput` inserts synthetic events into the input stream rather than guaranteeing delivery to the original target.
It is restricted by user interface privilege isolation, and its failure result does not identify that restriction as the cause.
Replay can also differ when focus, modifiers, cursor position, pointer capture, or the target window changes, or when an application consumes raw or injected input differently.
Windows can silently remove a timed-out low-level hook, so reliable detection of hook loss must not be assumed.

## Proposed implementation phases

1. Investigate conditional shortcuts as a separate prospective precursor, including where conditions are evaluated and how unavailable or stale context is handled.
2. Prototype Windows capture, condition handling, suppression, replay, and full press-to-release handoff before promising support for each gesture.
3. Design shortcut parsing, backend capabilities, binding and inhibition, and settings migration while preserving existing keyboard shortcuts, shortcut IDs, menu conditions, and import/export behavior.
4. Implement the mouse-trigger flow and capture dialog, including clear unsupported and inactive states.
5. Add focused tests and documentation, then investigate macOS, X11, and compositor-specific Wayland integrations independently.

Windows validation should cover ordinary clicks and drags, double presses, no matching menu, multiple matching gestures, changes in focus or modifiers, replay failure, injected input, elevated targets, secure desktops, rapid release before renderer readiness, swapped buttons, multiple monitors, and DPI scaling.
Test representative applications that use ordinary window messages as well as applications that use raw input or handle injected events differently.

## Open questions

- What is the complete precedence when double press overlaps with hold or drag, and what exact state-machine rules make hold and drag mutually exclusive?
- Should Windows use native condition matching, shared TypeScript matching, or another approach, and how can existing regex semantics be preserved?
- Can a native context snapshot be kept fresh enough for safe synchronous decisions, and what happens when it cannot?
- Which unmatched-input replay cases are reliable enough to support, and how can known unsafe contexts be identified?
- How should the menu-opening and gesture pipeline handle a release or cancellation before the renderer is ready without losing or duplicating a selection?
- How should fixed menu positions, pointer warping, button-specific menu behavior, inhibition, and multiple held buttons interact with a triggering gesture?
- What should the final shortcut syntax, capture dialog, status messages, and platform-specific fallback look like?

## References

- [Windows low-level mouse hook](https://learn.microsoft.com/en-us/windows/win32/winmsg/lowlevelmouseproc)
- [Windows low-level mouse event data](https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-msllhookstruct)
- [Windows SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput)
- [Windows mouse input and capture](https://learn.microsoft.com/en-us/windows/win32/inputdev/about-mouse-input)
- [Windows double-click interval](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getdoubleclicktime)
- [macOS event taps](https://developer.apple.com/documentation/coregraphics/cgevent/tapcreate(tap:place:options:eventsofinterest:callback:userinfo:))
- [macOS active and passive event filters](https://developer.apple.com/documentation/coregraphics/cgeventtapoptions)
- [X11 passive button grabs](https://www.x.org/releases/X11R7.7/doc/man/man3/XGrabButton.3.xhtml)
- [Niri mouse-click bindings](https://github.com/niri-wm/niri/wiki/Configuration:-Key-Bindings#mouse-click-bindings)
- [Global Shortcuts portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.GlobalShortcuts.html)
- [XDG shortcut specification](https://specifications.freedesktop.org/shortcuts/latest/)
