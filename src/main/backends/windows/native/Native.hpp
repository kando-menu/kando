//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

#ifndef NATIVE_HPP
#define NATIVE_HPP

#include <napi.h>

/**
 * This class allows moving the mouse pointer, simulating key presses, getting the active
 * window's name and app, and watching for changes of the active window on Windows.
 */
class Native : public Napi::Addon<Native> {
 public:
  Native(Napi::Env env, Napi::Object exports);

 private:
  /**
   * This function is called when the movePointer function is called from JavaScript. It
   * expects two numbers which are used for the relative movement of the pointer.
   * If something goes wrong, it throws a JavaScript exception.
   *
   * @param info The arguments passed to the movePointer function. It should contain two
   *             numbers.
   */
  void movePointer(const Napi::CallbackInfo& info);

  /**
   * This function is called when the simulateKey function is called from JavaScript. It
   * expects a number which is used as the scan code of the key to be pressed and a
   * boolean which indicates whether the key should be pressed or released.
   * If something goes wrong, it throws a JavaScript exception.
   *
   * @param info The arguments passed to the simulateKey function. It should contain a
   *             number and a boolean.
   */
  void simulateKey(const Napi::CallbackInfo& info);

  /**
   * This function is called when the getWMInfo function is called from JavaScript.
   * It returns the app and class of the currently active window, as well as the
   * current pointer position.
   *
   * @param info The arguments passed to the getWMInfo function. It should contain
   *            no arguments.
   */
  Napi::Value getWMInfo(const Napi::CallbackInfo& info);

  /**
   * This function is called when the watchWindows function is called from JavaScript. It
   * calls the given function whenever another window is focused and, if requested,
   * whenever the title of the focused window changes. A previous watch is replaced. It
   * throws a JavaScript exception if the foreground window cannot be watched.
   *
   * @param info The arguments passed to the watchWindows function. It should contain a
   *             boolean which indicates whether titles should be watched and a function.
   */
  void watchWindows(const Napi::CallbackInfo& info);

  /**
   * This function is called when the unwatchWindows function is called from JavaScript.
   * It stops watching windows. It is safe to call if windows are not watched.
   *
   * @param info The arguments passed to the unwatchWindows function. It should contain
   *             no arguments.
   */
  void unwatchWindows(const Napi::CallbackInfo& info);

  /**
   * This function is called when the getOpenWindows function is called from JavaScript.
   * It returns an array of objects, each with an 'app' and a 'window' property,
   * representing all currently open windows.
   *
   * @param info The arguments passed to the getOpenWindows function. It should contain
   *             no arguments.
   */
  Napi::Value getOpenWindows(const Napi::CallbackInfo& info);

  /**
   * This function is called when the focusWindow function is called from JavaScript.
   * It focuses the window with the given window title and app name.
   *
   * @param info The arguments passed to the focusWindow function. It should contain
   *             two strings: the window title and the app name.
   */
  void focusWindow(const Napi::CallbackInfo& info);

  /**
   * After maximizing a window, the acrylic effect is sometimes broken. This function
   * is called after window creation to fix the acrylic effect. See here:
   * https://github.com/electron/electron/issues/42393
   *
   * @param info The arguments passed to the fixAcrylicEffect function. It should contain
   *           the window handle.
   */
  void fixAcrylicEffect(const Napi::CallbackInfo& info);

  /**
   * This function returns a list of all installed applications.
   *
   * @param info The arguments passed to the listInstalledApplications function. It should
   * contain no arguments.
   */
  Napi::Value listInstalledApplications(const Napi::CallbackInfo& info);
};

#endif // NATIVE_HPP