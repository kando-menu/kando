//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

#include "Native.hpp"

#include <AppKit/AppKit.h>
#include <ApplicationServices/ApplicationServices.h>
#include <Carbon/Carbon.h>
#include <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

#include <iostream>
#include <sys/mman.h>
#include <unistd.h>

//////////////////////////////////////////////////////////////////////////////////////////

namespace {

// Draws the given icon into a 64x64 bitmap and returns it as a base64-encoded PNG data
// URL. Returns nil if this fails.
NSString* iconToBase64(NSImage* icon) {
  NSImage* resizedIcon =
      [[[NSImage alloc] initWithSize:NSMakeSize(64, 64)] autorelease];
  [resizedIcon lockFocus];
  [icon drawInRect:NSMakeRect(0, 0, 64, 64)
            fromRect:NSZeroRect
           operation:NSCompositingOperationSourceOver
            fraction:1.0
      respectFlipped:YES
               hints:@{
                 NSImageHintInterpolation: @(NSImageInterpolationHigh)
               }];
  [resizedIcon unlockFocus];

  NSData* tiffData = [resizedIcon TIFFRepresentation];
  if (!tiffData) {
    return nil;
  }

  NSBitmapImageRep* rep        = [NSBitmapImageRep imageRepWithData:tiffData];
  NSData*           pngData    = [rep representationUsingType:NSBitmapImageFileTypePNG
                                      properties:@{}];
  NSString*         base64Icon = [pngData base64EncodedStringWithOptions:0];
  if (!base64Icon) {
    return nil;
  }

  return [NSString stringWithFormat:@"data:image/png;base64,%@", base64Icon];
}

// The genericIcon is the base64-encoded icon which macOS uses for apps without an icon.
Napi::Object processAppAtPath(
    const Napi::Env& env, NSString* appPath, NSString* genericIcon) {

  NSBundle* bundle = [NSBundle bundleWithPath:appPath];
  if (!bundle) {
    return Napi::Object();
  }

  const bool isSystemApp = [appPath hasPrefix:@"/System/"];

  // Filter out bundles that are pure background processes with no UI at all. Note that
  // we deliberately do *not* filter out LSUIElement apps: that flag only means "no Dock
  // icon", not "not user-launchable" — lots of everyday menu-bar-only apps (and Kando
  // itself) set it, so excluding them hid apps that were actually installed.
  // Some of these menu-bar apps (e.g. BetterDisplay or OneDrive) set LSBackgroundOnly in
  // addition to LSUIElement, so we keep apps which set both. This does not apply to the
  // apps shipped with macOS, as those are internal agents.
  NSDictionary* infoDict = [bundle infoDictionary];
  if (infoDict) {
    const bool isBackgroundOnly = [infoDict[@"LSBackgroundOnly"] boolValue];
    const bool isMenuBarApp = [infoDict[@"LSUIElement"] boolValue] && !isSystemApp;
    if (isBackgroundOnly && !isMenuBarApp) {
      return Napi::Object();
    }
  }

  // If there is no executable, this is likely not a user-visible app.
  NSString* execName = [bundle objectForInfoDictionaryKey:@"CFBundleExecutable"];
  if (!execName || [execName length] == 0) {
    return Napi::Object();
  }

  // If there is no icon at all, skip — many helpers/agents don't expose a proper icon.
  NSImage* icon = [[NSWorkspace sharedWorkspace] iconForFile:appPath];
  if (!icon || [icon size].width == 0) {
    return Napi::Object();
  }

  NSString* name = [[bundle objectForInfoDictionaryKey:@"CFBundleName"] description];

  // The bundle's file name (e.g. "Safari" for "Safari.app") is what "open -a" expects
  // and what a file dropped from the Finder is named, so we use it as our id below.
  NSString* bundleFileName = [[appPath lastPathComponent] stringByDeletingPathExtension];

  if (!name) {
    name = bundleFileName;
  }

  NSString* base64Icon = iconToBase64(icon);
  if (!base64Icon) {
    return Napi::Object();
  }

  // Many internal agents of macOS have no icon of their own, so they get the generic one.
  // Third-party apps without an icon are kept, as users may want to launch them.
  if (isSystemApp && [base64Icon isEqualToString:genericIcon]) {
    return Napi::Object();
  }

  Napi::Object appInfo = Napi::Object::New(env);
  appInfo.Set("name", Napi::String::New(env, name.UTF8String));
  appInfo.Set("id", Napi::String::New(env, bundleFileName.UTF8String));
  appInfo.Set("base64Icon", Napi::String::New(env, base64Icon.UTF8String));
  return appInfo;
}

std::string getAppNameFromPID(pid_t pid) {
  NSRunningApplication* app =
      [NSRunningApplication runningApplicationWithProcessIdentifier:pid];

  if (app.bundleIdentifier) {
    return app.bundleIdentifier.UTF8String;
  }

  if (app.localizedName) {
    return app.localizedName.UTF8String;
  }

  return "";
}

bool appMatches(NSRunningApplication* app, const std::string& targetAppName) {
  if (!app) {
    return false;
  }

  if (app.bundleIdentifier) {
    if (targetAppName == app.bundleIdentifier.UTF8String) {
      return true;
    }
  }

  if (app.localizedName) {
    if (targetAppName == app.localizedName.UTF8String) {
      return true;
    }
  }

  return false;
}

bool raiseWindow(NSRunningApplication* app, NSString* targetWindowName) {
  if (!app) {
    return false;
  }

  AXUIElementRef appElement = AXUIElementCreateApplication(app.processIdentifier);
  if (!appElement) {
    return false;
  }

  CFTypeRef windowsValue = nullptr;
  AXError   windowsError = AXUIElementCopyAttributeValue(
      appElement, kAXWindowsAttribute, &windowsValue);

  if (windowsError != kAXErrorSuccess || !windowsValue ||
      CFGetTypeID(windowsValue) != CFArrayGetTypeID()) {
    if (windowsValue) {
      CFRelease(windowsValue);
    }
    CFRelease(appElement);
    return false;
  }

  CFArrayRef windows = static_cast<CFArrayRef>(windowsValue);
  bool       focused = false;

  for (CFIndex i = 0; i < CFArrayGetCount(windows); ++i) {
    AXUIElementRef window =
        static_cast<AXUIElementRef>(const_cast<void*>(CFArrayGetValueAtIndex(windows, i)));

    if (!window) {
      continue;
    }

    CFTypeRef titleValue = nullptr;
    AXError   titleError =
        AXUIElementCopyAttributeValue(window, kAXTitleAttribute, &titleValue);

    if (titleError != kAXErrorSuccess || !titleValue ||
        CFGetTypeID(titleValue) != CFStringGetTypeID()) {
      if (titleValue) {
        CFRelease(titleValue);
      }
      continue;
    }

    NSString* title = (__bridge NSString*)titleValue;
    bool      isMatch = title && [title isEqualToString:targetWindowName];
    CFRelease(titleValue);

    if (!isMatch) {
      continue;
    }

    [app activateWithOptions:NSApplicationActivateIgnoringOtherApps];
    AXUIElementPerformAction(window, kAXRaiseAction);

    AXUIElementSetAttributeValue(window, kAXMainAttribute, kCFBooleanTrue);
    AXUIElementSetAttributeValue(window, kAXFocusedAttribute, kCFBooleanTrue);
    focused = true;
    break;
  }

  CFRelease(windowsValue);
  CFRelease(appElement);
  return focused;
}

} // namespace

Native::Native(Napi::Env env, Napi::Object exports) {
  DefineAddon(exports,
      {
          InstanceMethod("movePointer", &Native::movePointer),
          InstanceMethod("simulateKey", &Native::simulateKey),
          InstanceMethod("getActiveWindow", &Native::getActiveWindow),
          InstanceMethod("getOpenWindows", &Native::getOpenWindows),
          InstanceMethod("focusWindow", &Native::focusWindow),
          InstanceMethod("listInstalledApplications", &Native::listInstalledApplications),
      });
}

//////////////////////////////////////////////////////////////////////////////////////////

Native::~Native() {
}

//////////////////////////////////////////////////////////////////////////////////////////

void Native::movePointer(const Napi::CallbackInfo& info) {

  // We need to check the number of arguments and their types. If something is wrong, we
  // throw a JavaScript exception.
  Napi::Env env = info.Env();

  if (info.Length() != 2 || !info[0].IsNumber() || !info[1].IsNumber()) {
    Napi::Error::New(env, "Two Numbers expected!").ThrowAsJavaScriptException();
    return;
  }

  int32_t dx = info[0].As<Napi::Number>().Int32Value();
  int32_t dy = info[1].As<Napi::Number>().Int32Value();

  // Get the current mouse position.
  CGEventRef event = CGEventCreate(NULL);
  CGPoint    pos   = CGEventGetLocation(event);
  CFRelease(event);

  // Move the pointer.
  CGWarpMouseCursorPosition(CGPointMake(dx + pos.x, dy + pos.y));
}

//////////////////////////////////////////////////////////////////////////////////////////

void Native::simulateKey(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();

  // Make sure we have access to the event tap.
  if (!CGRequestPostEventAccess()) {
    Napi::Error::New(env, "Please give accessibility permissions to Kando!")
        .ThrowAsJavaScriptException();
    return;
  }

  // We need to check the number of arguments and their types. If something is wrong, we
  // throw a JavaScript exception.
  if (info.Length() != 2 || !info[0].IsNumber() || !info[1].IsBoolean()) {
    Napi::TypeError::New(env, "Number and Boolean expected").ThrowAsJavaScriptException();
  }

  int32_t keycode = info[0].As<Napi::Number>().Int32Value();
  bool    press   = info[1].As<Napi::Boolean>().Value();

  auto setOrReleaseBit = [](uint32_t& mask, uint32_t bit, bool set) {
    if (set) {
      mask |= bit;
    } else {
      mask &= ~bit;
    }
  };

  // If this is a modifier key, we need to update our internal modifier mask.
  if (keycode == kVK_Command) {
    setOrReleaseBit(mLeftModifierMask, kCGEventFlagMaskCommand, press);
  } else if (keycode == kVK_RightCommand) {
    setOrReleaseBit(mRightModifierMask, kCGEventFlagMaskCommand, press);
  } else if (keycode == kVK_Shift) {
    setOrReleaseBit(mLeftModifierMask, kCGEventFlagMaskShift, press);
  } else if (keycode == kVK_RightShift) {
    setOrReleaseBit(mRightModifierMask, kCGEventFlagMaskShift, press);
  } else if (keycode == kVK_Control) {
    setOrReleaseBit(mLeftModifierMask, kCGEventFlagMaskControl, press);
  } else if (keycode == kVK_RightControl) {
    setOrReleaseBit(mRightModifierMask, kCGEventFlagMaskControl, press);
  } else if (keycode == kVK_Option) {
    setOrReleaseBit(mLeftModifierMask, kCGEventFlagMaskAlternate, press);
  } else if (keycode == kVK_RightOption) {
    setOrReleaseBit(mRightModifierMask, kCGEventFlagMaskAlternate, press);
  }

  // Create a key event.
  CGEventSourceRef src = CGEventSourceCreate(kCGEventSourceStateHIDSystemState);
  CGEventRef event = CGEventCreateKeyboardEvent(src, keycode, press);
  CFRelease(src);

  // Add modifier flags without removing system flags.
  CGEventFlags flags = CGEventGetFlags(event);
  flags |= (mLeftModifierMask | mRightModifierMask);
  CGEventSetFlags(event, flags);

  // Post at session level for reliability.
  CGEventPost(kCGSessionEventTap, event);

  CFRelease(event);
}

//////////////////////////////////////////////////////////////////////////////////////////

Napi::Value Native::getActiveWindow(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();

  // Set default values.
  Napi::Object result = Napi::Object::New(env);
  result.Set("name", Napi::String::New(env, ""));
  result.Set("app", Napi::String::New(env, ""));

  // We get the PID of the frontmost application and then iterate over all windows to
  // find the first one with the same PID.
  auto app = NSWorkspace.sharedWorkspace.frontmostApplication;

  if (app) {

    std::string appName;

    // We prefer the bundle identifier, but if it is not available we use the
    // localizedName. The former is more portable and more specific.
    if (app.bundleIdentifier) {
      appName = app.bundleIdentifier.UTF8String;
    }

    if (appName.empty() && app.localizedName) {
      appName = app.localizedName.UTF8String;
    }

    result.Set("app", Napi::String::New(env, appName));

    // Now we iterate over all windows and find the first one with the same PID.
    CFArrayRef windows =
        CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly, kCGNullWindowID);

    for (NSMutableDictionary* entry in (NSArray*)windows) {
      NSInteger pid = [[entry objectForKey:(id)kCGWindowOwnerPID] integerValue];

      if (pid == app.processIdentifier) {
        NSString* name = [entry objectForKey:(id)kCGWindowName];

        if (name) {
          result.Set("name", Napi::String::New(env, name.UTF8String));
        } else {
          result.Set(
              "name", Napi::String::New(env, "Missing Screen Recording Permissions"));
          std::cout
              << "Failed to get window name for app " << appName
              << ". Maybe you need to enable screen recording permissions for Kando?"
              << std::endl;
        }

        break;
      }
    }

    CFRelease(windows);
  }

  return result;
}

//////////////////////////////////////////////////////////////////////////////////////////

Napi::Value Native::listInstalledApplications(const Napi::CallbackInfo& info) {
  Napi::Env   env    = info.Env();
  Napi::Array result = Napi::Array::New(env);

  @autoreleasepool {
    // Note: "/System/Library/CoreServices/Applications" is deliberately not listed
    // separately here — it is a subdirectory of "/System/Library/CoreServices" below,
    // so the recursive enumerator already visits it. Listing both produced a duplicate
    // entry (same id, same name) for every app in that folder.
    NSArray<NSString*>* appDirs = @[
      @"/Applications", @"/System/Applications", @"/System/Library/CoreServices",
      [NSHomeDirectory() stringByAppendingPathComponent:@"Applications"],
      [NSHomeDirectory() stringByAppendingPathComponent:@"Library/Applications"]
    ];

    // Guards against the same app bundle being added twice, in case any of the
    // directories above end up overlapping (e.g. one being a subdirectory of another).
    NSMutableSet<NSString*>* seenPaths = [NSMutableSet set];

    NSString* genericIcon = iconToBase64(
        [[NSWorkspace sharedWorkspace] iconForContentType:UTTypeApplicationBundle]);

    NSFileManager* fm = [NSFileManager defaultManager];
    for (NSString* dir in appDirs) {
      NSDirectoryEnumerator* enumerator = [fm enumeratorAtPath:dir];
      NSString*              file;
      while ((file = [enumerator nextObject])) {
        if ([[file pathExtension] isEqualToString:@"app"]) {
          NSString* fullPath = [dir stringByAppendingPathComponent:file];
          if (![seenPaths containsObject:fullPath]) {
            [seenPaths addObject:fullPath];
            Napi::Object appInfo = processAppAtPath(env, fullPath, genericIcon);
            if (!appInfo.IsEmpty()) {
              result.Set(result.Length(), appInfo);
            }
          }
          [enumerator skipDescendants];
        }
      }
    }
  }

  return result;
}

//////////////////////////////////////////////////////////////////////////////////////////

Napi::Value Native::getOpenWindows(const Napi::CallbackInfo& info) {
  Napi::Env   env    = info.Env();
  Napi::Array result = Napi::Array::New(env);

  // Include off-screen/minimized windows as well and avoid desktop-only elements.
  CGWindowListOption listOptions = static_cast<CGWindowListOption>(
      kCGWindowListOptionAll | kCGWindowListExcludeDesktopElements);

  CFArrayRef windows =
      CGWindowListCopyWindowInfo(listOptions, kCGNullWindowID);

  if (!windows) {
    return result;
  }

  uint32_t index = 0;
  for (NSDictionary* entry in (NSArray*)windows) {
    NSString* windowName = [entry objectForKey:(id)kCGWindowName];

    NSInteger pid = [[entry objectForKey:(id)kCGWindowOwnerPID] integerValue];
    if (pid <= 0) {
      continue;
    }

    std::string appName = getAppNameFromPID(static_cast<pid_t>(pid));
    if (appName.empty()) {
      NSString* ownerName = [entry objectForKey:(id)kCGWindowOwnerName];
      if (!ownerName || [ownerName length] == 0) {
        continue;
      }
      appName = ownerName.UTF8String;
    }

    NSString* resolvedWindowName = windowName;
    if (!resolvedWindowName || [resolvedWindowName length] == 0) {
      NSString* ownerName = [entry objectForKey:(id)kCGWindowOwnerName];
      if (ownerName && [ownerName length] > 0) {
        resolvedWindowName = ownerName;
      } else {
        resolvedWindowName = @"Untitled Window";
      }
    }

    Napi::Object obj = Napi::Object::New(env);
    obj.Set("app", Napi::String::New(env, appName));
    obj.Set("window", Napi::String::New(env, resolvedWindowName.UTF8String));
    result.Set(index++, obj);
  }

  CFRelease(windows);
  return result;
}

//////////////////////////////////////////////////////////////////////////////////////////

void Native::focusWindow(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();

  if (info.Length() != 2 || !info[0].IsString() || !info[1].IsString()) {
    Napi::TypeError::New(env, "Two strings expected").ThrowAsJavaScriptException();
    return;
  }

  std::string targetWindowName = info[0].As<Napi::String>().Utf8Value();
  std::string targetAppName    = info[1].As<Napi::String>().Utf8Value();

  if (targetWindowName.empty() || targetAppName.empty()) {
    return;
  }

  NSString* targetWindowNameNs =
      [NSString stringWithUTF8String:targetWindowName.c_str()];

  NSArray<NSRunningApplication*>* runningApps =
      [[NSWorkspace sharedWorkspace] runningApplications];

  for (NSRunningApplication* app in runningApps) {
    if (!appMatches(app, targetAppName)) {
      continue;
    }

    if (raiseWindow(app, targetWindowNameNs)) {
      return;
    }

    // Fallback: At least activate the app if focusing a specific window failed.
    [app activateWithOptions:NSApplicationActivateIgnoringOtherApps];
    return;
  }
}

//////////////////////////////////////////////////////////////////////////////////////////

// This generates the addon and makes it available to JavaScript.
NODE_API_ADDON(Native)

//////////////////////////////////////////////////////////////////////////////////////////
