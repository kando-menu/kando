//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import React from 'react';
import classNames from 'classnames';
import AutoSizer from 'react-virtualized-auto-sizer';
import { FixedSizeGrid as Grid } from 'react-window';

import { IconThemeRegistry } from '../../../common/icon-themes/icon-theme-registry';
import { SimpleIconsTheme } from '../../../common/icon-themes/simple-icons-theme';
import ThemedIcon from './ThemedIcon';

import * as classes from './GridIconPicker.module.scss';

type Props = {
  /** Function to call whenever a new icon is selected. */
  readonly onChange?: (icon: string, theme: string) => void;

  /**
   * Function to call when the picker should be closed. This is emitted if the user
   * double-clicks an icon.
   */
  readonly onClose?: () => void;

  /**
   * Initially selected icon. If this is not in the given theme, nothing will be selected.
   * If it is in the theme, it will be selected and the grid will scroll to the icon.
   */
  readonly selectedIcon: string;

  /** The theme of the selected icon. Only used if the icons of all themes are shown. */
  readonly selectedTheme: string;

  /** The icon theme. If omitted, the icons of all themes are shown. */
  readonly theme?: string;

  /** The current filter term. Only icons matching this will be shown. */
  readonly filterTerm: string;
};

/**
 * An icon picker which shows a virtualized grid of icons. Icons are only shown when they
 * are scrolled into view. Overall, this allows for decent performance even with a large
 * number of icons.
 *
 * The icons are retrieved from the IconThemeRegistry, either from the given theme or from
 * all themes.
 *
 * @param props - The properties for the icon picker component.
 * @returns A grid icon picker element.
 */
export default function GridIconPicker(props: Props) {
  const [gridInstance, setGridInstance] = React.useState<Grid | null>(null);

  // Listing the icons is expensive, so we only do it when the theme or filter term
  // changes.
  const icons = React.useMemo(() => {
    const registry = IconThemeRegistry.getInstance();
    if (!props.theme) {
      return registry.listAllIcons(props.filterTerm);
    }

    return registry
      .getTheme(props.theme)
      .iconPickerInfo.listIcons(props.filterTerm)
      .map((icon) => ({ icon, theme: props.theme }));
  }, [props.theme, props.filterTerm]);

  const columns = 8;
  const rows = Math.ceil(icons.length / columns);
  const selectedIndex = icons.findIndex(
    ({ icon, theme }) =>
      icon === props.selectedIcon && (props.theme || theme === props.selectedTheme)
  );

  type CellProps = {
    style: React.CSSProperties;
    rowIndex: number;
    columnIndex: number;
  };

  const cell: React.FC<CellProps> = ({ style, columnIndex, rowIndex }) => {
    const index = rowIndex * columns + columnIndex;

    if (index >= icons.length) {
      return null;
    }

    const { icon, theme } = icons[index];
    const iconTheme = IconThemeRegistry.getInstance().getTheme(theme);

    // If the theme is a SimpleIconsTheme, we can use its getTitle method to get a more
    // descriptive title for the icon. Otherwise, we just use the icon name.
    const title = iconTheme instanceof SimpleIconsTheme ? iconTheme.getTitle(icon) : icon;

    return (
      <button
        className={classNames(
          classes.pickerIcon,
          index === selectedIndex && classes.selected
        )}
        data-tooltip-content={props.theme ? title : `${iconTheme.name}: ${title}`}
        data-tooltip-id="main-tooltip"
        style={style}
        type="button"
        onClick={() => props.onChange(icon, theme)}
        onDoubleClick={props.onClose}>
        <ThemedIcon name={icon} size="80%" theme={theme} />
      </button>
    );
  };

  React.useEffect(() => {
    if (gridInstance && selectedIndex >= 0) {
      gridInstance.scrollToItem({
        align: 'center',
        columnIndex: selectedIndex % columns,
        rowIndex: Math.floor(selectedIndex / columns),
      });
    }
  }, [selectedIndex, gridInstance]);

  return (
    <div style={{ flexGrow: 1, minHeight: 0 }}>
      <AutoSizer>
        {({ width, height }: { readonly width: number; readonly height: number }) => (
          <Grid
            ref={setGridInstance}
            columnCount={columns}
            columnWidth={width / columns - 1}
            height={height}
            overscanRowCount={10}
            rowCount={rows}
            rowHeight={width / columns - 1}
            width={width}>
            {cell}
          </Grid>
        )}
      </AutoSizer>
    </div>
  );
}
