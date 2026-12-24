//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { EventEmitter } from 'events';
import { Vec2 } from '../../common';

/**
 * This type describes the state of a gamepad. It contains the current values of all axes
 * and buttons as well as the last computed stick position.
 */
export type GamepadState = {
  axes: number[];
  buttons: GamepadButton[];
  lastStickPosition: Vec2;
};

/**
 * This class provides an interface to the gamepad API. It emits events when buttons are
 * pressed or released. It also emits events when axis values change. It does not expose
 * the raw gamepad API but normalizes the data and provides a more high-level interface.
 * For instance, it does not differentiate between multiple gamepads and always emits
 * events for all connected gamepads.
 *
 * @fires buttondown - When a button is pressed. The button index and the latest 2D stick
 *   position are passed as arguments.
 * @fires buttonup - When a button is released. The button index and the latest 2D stick
 *   position are passed as arguments.
 * @fires stickmotion - When an axis value changes. The 2D position of the stick and a
 *   boolean indicating that any button is currently pressed are passed as arguments.
 */
export class Gamepad extends EventEmitter {
  /** This value is used as a deadzone for the gamepad axes. */
  public axisDeadzone = 0.3;

  /** This array contains the current state of all gamepads. */
  private gamepadStates: GamepadState[] = [];

  /** This flag is set to true when the poll method should stop polling. */
  private stopPolling = true;

  /** The currently scheduled animation frame, if any. */
  private animationFrame: number | null = null;

  /** Whether gamepad polling is enabled by the user. */
  private pollingEnabled = false;

  /** Whether the renderer window is currently focused. */
  private windowFocused = document.hasFocus();

  /** Creates a new Gamepad instance and listens for window focus changes. */
  constructor() {
    super();

    // Start polling the gamepad API when the window is focused.
    window.addEventListener('focus', () => {
      this.windowFocused = true;
      this.updatePolling();
    });

    // Stop polling the gamepad API when the window is blurred.
    window.addEventListener('blur', () => {
      this.windowFocused = false;
      this.updatePolling();
    });
  }

  /** Enables or disables gamepad polling. */
  public setEnabled(enabled: boolean) {
    this.pollingEnabled = enabled;
    this.updatePolling();
  }

  /** Starts or stops polling according to the setting and window focus. */
  private updatePolling() {
    const shouldPoll = this.pollingEnabled && this.windowFocused;

    if (shouldPoll && this.stopPolling) {
      this.stopPolling = false;
      this.poll();
    } else if (!shouldPoll) {
      this.stopPolling = true;

      if (this.animationFrame !== null) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
    }
  }

  /** This method is called every frame to poll the gamepad API. */
  private poll() {
    if (this.stopPolling) {
      return;
    }

    navigator.getGamepads().forEach((gamepad, index) => {
      if (gamepad) {
        if (!this.gamepadStates[index]) {
          this.gamepadStates[index] = {
            axes: gamepad.axes.map(() => 0),
            buttons: gamepad.buttons.map(() => ({
              pressed: false,
              touched: false,
              value: 0,
            })),
            lastStickPosition: { x: 0, y: 0 },
          };
        }

        const state = this.gamepadStates[index];
        state.axes = gamepad.axes.map((axis) => axis);

        // Emit the buttondown and buttonup events for all changed buttons.
        gamepad.buttons.forEach((button, index_) => {
          if (state.buttons[index_].pressed !== button.pressed) {
            state.buttons[index_] = button;
            this.onButtonChange(index, index_);
          }
        });

        // Potentially emit the stickmotion event.
        this.onAxisChange(index);
      }
    });

    if (!this.stopPolling) {
      this.animationFrame = requestAnimationFrame(() => {
        this.animationFrame = null;
        this.poll();
      });
    }
  }

  /**
   * This method is called every frame. We look for the stick with the biggest absolute
   * axis value and consider this to be the "active" stick. We then emit the stickmotion
   * event if the stick moved since the last frame.
   *
   * @param gamepadIndex - The index of the gamepad that was changed.
   */
  private onAxisChange(gamepadIndex: number) {
    const gamepadState = this.gamepadStates[gamepadIndex];

    // Search for the axis with the biggest absolute value.
    let axisIndex = 0;
    let maxValue = 0;

    // We only check the first 4 axes as they correspond to the sticks.
    // See https://w3c.github.io/gamepad/#remapping
    for (let index = 0; index < 4; ++index) {
      const value = Math.abs(gamepadState.axes[index]);
      if (value > maxValue) {
        maxValue = value;
        axisIndex = index;
      }
    }

    // If it's the first or the second axis, the left stick is our active stick.
    // See https://w3c.github.io/gamepad/#remapping
    let xAxis = 0;
    let yAxis = 1;

    // Else the right stick is the active stick.
    if (axisIndex === 2 || axisIndex === 3) {
      xAxis = 2;
      yAxis = 3;
    }

    const x = gamepadState.axes[xAxis];
    const y = gamepadState.axes[yAxis];

    const tilt = Math.sqrt(x * x + y * y);
    const stickPosition = {
      x: tilt > this.axisDeadzone ? x : 0,
      y: tilt > this.axisDeadzone ? y : 0,
    };

    if (
      stickPosition.x !== gamepadState.lastStickPosition.x ||
      stickPosition.y !== gamepadState.lastStickPosition.y
    ) {
      gamepadState.lastStickPosition = stickPosition;

      this.emit('stickmotion', stickPosition, this.isAnyButtonPressed(gamepadIndex));
    }
  }

  /**
   * This method is called when a button is pressed or released. It emits the buttondown
   * or buttonup event.
   *
   * @param gamepadIndex - The index of the gamepad that was changed.
   * @param buttonIndex - The index of the button that was changed.
   */
  private onButtonChange(gamepadIndex: number, buttonIndex: number) {
    const pressed = this.gamepadStates[gamepadIndex].buttons[buttonIndex].pressed;
    this.emit(
      pressed ? 'buttondown' : 'buttonup',
      buttonIndex,
      this.gamepadStates[gamepadIndex].lastStickPosition
    );
  }

  /**
   * Returns true if any button of the gamepad with the given index is pressed.
   *
   * @param gamepadIndex - The index of the gamepad to check.
   * @returns True if any button of the gamepad with the given index is pressed.
   */
  private isAnyButtonPressed(gamepadIndex: number) {
    const state = this.gamepadStates[gamepadIndex];
    return state.buttons.some((button) => button.pressed);
  }
}
