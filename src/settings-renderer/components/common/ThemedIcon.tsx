//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import React from 'react';
import type { IconStyle } from '../../../common';

import * as classes from './ThemedIcon.module.scss';
import {
  IconThemeRegistry,
  resolveIconTheme,
} from '../../../common/icon-themes/icon-theme-registry';

type Props = {
  /** The name of the icon. */
  readonly name: string;

  /** The name of the icon theme to take the icon from. */
  readonly theme: string;

  readonly iconStyle?: IconStyle;

  /** The size of the icon. */
  readonly size?: number | string;
};

/**
 * A component which displays an icon from a Kando icon theme.
 *
 * @param props - The properties for the icon.
 * @returns An icon component.
 */
export default function ThemedIcon(props: Props) {
  const iconRef = React.useRef<HTMLDivElement>(null);

  const registry = IconThemeRegistry.getInstance();
  const { theme, style } = resolveIconTheme(props.theme, props.iconStyle);

  React.useLayoutEffect(() => {
    iconRef.current.replaceChildren(registry.createIcon(theme, props.name));
  }, [registry, theme, props.name]);

  React.useLayoutEffect(() => {
    registry.applyIconStyle(
      iconRef.current.firstElementChild as HTMLElement,
      theme,
      style
    );
  }, [registry, theme, props.name, style]);

  return (
    <div
      ref={iconRef}
      className={classes.icon}
      style={{ minWidth: props.size, minHeight: props.size }}
    />
  );
}
