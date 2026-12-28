//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { WindowWithAPIs } from '../../settings-window-api';
declare const window: WindowWithAPIs;

import React from 'react';
import i18next from 'i18next';
import { TbBackspaceFilled, TbReload } from 'react-icons/tb';

import {
  Modal,
  ThemedIcon,
  Button,
  Note,
  Base64IconPicker,
  GridIconPicker,
  Dropdown,
} from '.';

import type { IconStyle } from '../../../common';
import IconStyleEditor from './IconStyleEditor';
import {
  IconThemeRegistry,
  resolveIconTheme,
} from '../../../common/icon-themes/icon-theme-registry';

import * as classes from './IconChooserButton.module.scss';

type Props = {
  /** Called when the icon or its appearance changes. */
  readonly onChange: (icon: string, theme: string, iconStyle?: IconStyle) => void;
  readonly iconStyle?: IconStyle;

  /** Name of the icon. */
  readonly icon: string;

  /** Name of the icon theme. */
  readonly theme: string;

  /** The size of the icon. */
  readonly iconSize?: number | string;

  /** Size of the button. Defaults to 'medium'. */
  readonly buttonSize?: 'small' | 'medium' | 'large';

  /** Forwarded to the button component. */
  readonly isGrouped?: boolean;

  /** Forwards the variant to the button component. Defaults to 'secondary'. */
  readonly variant?: 'primary' | 'secondary' | 'invisible' | 'tool' | 'pill';
};

// Remember the theme being browsed when the picker is reopened for the same icon.
let lastSelection: { icon: string; theme: string; browsing: string };

/** A button for choosing and adjusting the icon of a menu item or collection. */
export default function IconChooserButton(props: Props) {
  const [reloadCount, setReloadCount] = React.useState(0);
  const [isOpen, setIsOpen] = React.useState(false);
  const close = React.useCallback(() => setIsOpen(false), []);
  const [filterTerm, setFilterTerm] = React.useState('');
  const selected = resolveIconTheme(props.theme, props.iconStyle);
  const [theme, setTheme] = React.useState(selected.theme);

  React.useEffect(() => {
    const resume =
      lastSelection?.icon === props.icon && lastSelection.theme === selected.theme;
    setTheme(resume ? lastSelection.browsing : selected.theme);
  }, [selected.theme, props.icon]);

  // Reload the icon pickers when the icon themes are reloaded.
  React.useEffect(() => {
    const onReload = () => {
      setReloadCount((count) => count + 1);
    };

    IconThemeRegistry.getInstance().on('reload-icon-themes', onReload);
    return () => {
      IconThemeRegistry.getInstance().off('reload-icon-themes', onReload);
    };
  }, []);

  const pickerInfo = IconThemeRegistry.getInstance().getIconPickerInfo(theme);

  const selectIcon = (icon: string) => {
    // Position adjustments belong to the current artwork. Keep compatible colors.
    if (icon === props.icon && theme === selected.theme) {
      return;
    }
    const color = selected.style?.color;
    const keepColor =
      pickerInfo.usesTextColor &&
      color &&
      (color !== 'brand' || theme === 'simple-icons');
    props.onChange(icon, theme, keepColor ? { color } : undefined);
  };

  const getPicker = () => {
    if (pickerInfo.type === 'list') {
      return (
        <GridIconPicker
          key={`${theme}-${reloadCount}`}
          filterTerm={filterTerm}
          selectedIcon={selected.theme === theme ? props.icon : undefined}
          useBrandColors={selected.style?.color === 'brand' && theme === 'simple-icons'}
          theme={theme}
          onChange={selectIcon}
          onClose={close}
        />
      );
    } else if (pickerInfo.type === 'base64') {
      return (
        <Base64IconPicker
          key={`${theme}-${reloadCount}`}
          initialValue={selected.theme === theme ? props.icon : ''}
          onChange={selectIcon}
        />
      );
    }
    return null;
  };

  const allThemes = Array.from(
    IconThemeRegistry.getInstance().getThemes().entries()
  ).sort((a, b) => a[1].name.localeCompare(b[1].name));

  return (
    <div>
      <Button
        ariaLabel={i18next.t('settings.icon-picker-dialog.choose-icon')}
        icon={
          <ThemedIcon
            iconStyle={props.iconStyle}
            name={props.icon}
            size={props.iconSize}
            theme={props.theme}
          />
        }
        isGrouped={props.isGrouped}
        size={props.buttonSize}
        variant={props.variant}
        onClick={() => setIsOpen(true)}
      />
      <Modal
        isVisible={isOpen}
        marginTop={64}
        maxWidth={680}
        paddingBottom={12}
        paddingLeft={24}
        paddingRight={24}
        onClose={close}>
        <div
          aria-label={i18next.t('settings.icon-picker-dialog.choose-icon')}
          aria-modal="true"
          className={classes.panel}
          role="dialog">
          <IconStyleEditor
            icon={props.icon}
            iconStyle={selected.style}
            theme={selected.theme}
            onChange={(style) => props.onChange(props.icon, selected.theme, style)}
            onClose={close}
          />
          <div className={classes.container}>
            <div className={classes.row}>
              <div className={classes.iconThemeSelector}>
                <Dropdown
                  initialValue={theme}
                  options={allThemes.map(([key, name]) => ({
                    value: key,
                    label: name.name,
                  }))}
                  onChange={(browsing) => {
                    lastSelection = { icon: props.icon, theme: selected.theme, browsing };
                    setTheme(browsing);
                  }}
                />
                <Button
                  isGrouped
                  icon={<TbReload />}
                  size="small"
                  tooltip={i18next.t('settings.icon-picker-dialog.reload-button-tooltip')}
                  onClick={() => {
                    window.settingsAPI.reloadIconThemes();
                  }}
                />
              </div>
              {pickerInfo.type === 'list' && (
                <div className={classes.searchInput}>
                  <input
                    placeholder={i18next.t(
                      'settings.icon-picker-dialog.search-placeholder'
                    )}
                    type="text"
                    value={filterTerm}
                    onChange={(event) => {
                      setFilterTerm(event.target.value);
                    }}
                  />
                  <Button
                    isGrouped
                    icon={<TbBackspaceFilled />}
                    onClick={() => {
                      setFilterTerm('');
                    }}
                  />
                </div>
              )}
            </div>
            {getPicker()}
            <Note isCentered useMarkdown marginTop={10}>
              {pickerInfo.hint ||
                i18next.t('settings.icon-picker-dialog.hint', {
                  link: 'https://kando.menu/icon-themes/',
                })}
            </Note>
          </div>
        </div>
      </Modal>
    </div>
  );
}
