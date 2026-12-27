// SPDX-FileCopyrightText: Kando contributors
// SPDX-License-Identifier: MIT

import React from 'react';
import i18next from 'i18next';
import chroma from 'chroma-js';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import { TbRestore } from 'react-icons/tb';

import { clamp } from '../../../common/math';
import type { IconStyle } from '../../../common';
import { IconThemeRegistry } from '../../../common/icon-themes/icon-theme-registry';
import { Button, Dropdown, ThemedIcon } from '.';
import * as classes from './IconChooserButton.module.scss';

type Props = {
  readonly icon: string;
  readonly theme: string;
  readonly iconStyle?: IconStyle;
  readonly onChange: (style?: IconStyle) => void;
};

/** Edits the selected artwork independently of the theme being browsed in the grid. */
export default function IconStyleEditor(props: Props) {
  // Preview drags locally so a single gesture only adds one entry to the undo stack.
  const [draft, setDraft] = React.useState<IconStyle>();
  const dragRef = React.useRef<{ x: number; y: number }>(null);
  const style = draft ?? props.iconStyle ?? {};
  const { scale = 100, offsetX = 0, offsetY = 0, color } = style;
  const supportsBrand = props.theme === 'simple-icons';
  const mode = color?.startsWith('#')
    ? 'custom'
    : supportsBrand && color === 'brand'
      ? 'brand'
      : 'theme';
  const canTint = IconThemeRegistry.getInstance().getIconPickerInfo(
    props.theme
  ).usesTextColor;

  const beginDrag = (event: React.PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    dragRef.current = { x: event.clientX, y: event.clientY };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  };

  const commit = (next: IconStyle) => {
    // Only persist deviations from the menu theme's defaults.
    const overrides: IconStyle = {
      ...(next.scale && next.scale !== 100 && { scale: next.scale }),
      ...(next.offsetX && { offsetX: next.offsetX }),
      ...(next.offsetY && { offsetY: next.offsetY }),
      ...(next.color && { color: next.color }),
    };
    props.onChange(Object.keys(overrides).length ? overrides : undefined);
  };

  const change = (patch: IconStyle) => {
    const next = { ...style, ...patch };
    if (dragRef.current) {
      setDraft(next);
    } else {
      commit(next);
    }
  };

  const finishDrag = () => {
    dragRef.current = null;
    if (draft) {
      commit(draft);
      setDraft(undefined);
    }
  };

  const slider = (label: string, key: 'scale' | 'offsetX' | 'offsetY', value: number) => (
    <label className={classes.slider}>
      {label}
      <span>{value}%</span>
      <input
        aria-label={label}
        max={key === 'scale' ? 150 : 25}
        min={key === 'scale' ? 50 : -25}
        type="range"
        value={value}
        onPointerDown={beginDrag}
        onChange={(event) => change({ [key]: event.target.valueAsNumber })}
      />
    </label>
  );

  const reset = i18next.t('settings.icon-picker-dialog.reset');
  const custom = i18next.t('settings.icon-picker-dialog.custom-color');
  const colors: { value: string; label: string }[] = [
    { value: 'theme', label: i18next.t('settings.icon-picker-dialog.theme-color') },
  ];
  if (supportsBrand) {
    colors.push({
      value: 'brand',
      label: i18next.t('settings.icon-picker-dialog.brand-color'),
    });
  }
  colors.push({ value: 'custom', label: custom });

  return (
    <div className={classes.editor} onLostPointerCapture={finishDrag}>
      <div
        className={classes.preview}
        data-tooltip-content={i18next.t('settings.icon-picker-dialog.drag')}
        data-tooltip-id="main-tooltip"
        onPointerDown={beginDrag}
        onPointerMove={(event) => {
          const start = dragRef.current;
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) {
            return;
          }

          const percent = 100 / event.currentTarget.getBoundingClientRect().width;
          const move = (initial: number, delta: number) =>
            clamp(Math.round((initial ?? 0) + delta * percent), -25, 25);
          change({
            offsetX: move(props.iconStyle?.offsetX, event.clientX - start.x),
            offsetY: move(props.iconStyle?.offsetY, event.clientY - start.y),
          });
        }}>
        <ThemedIcon iconStyle={style} name={props.icon} size="100%" theme={props.theme} />
      </div>
      <div className={classes.reset}>
        <Button
          ariaLabel={reset}
          icon={<TbRestore />}
          isDisabled={!props.iconStyle}
          size="small"
          tooltip={reset}
          variant="tool"
          onClick={() => props.onChange(undefined)}
        />
      </div>
      {slider(i18next.t('settings.icon-picker-dialog.size'), 'scale', scale)}
      {slider(i18next.t('settings.icon-picker-dialog.offset-x'), 'offsetX', offsetX)}
      {slider(i18next.t('settings.icon-picker-dialog.offset-y'), 'offsetY', offsetY)}
      {canTint && (
        <Dropdown
          initialValue={mode}
          options={colors}
          onChange={(value) =>
            change({
              color:
                value === 'theme' ? undefined : value === 'brand' ? 'brand' : '#4080ff',
            })
          }
        />
      )}
      {canTint && mode === 'custom' && (
        <div className={classes.colors}>
          <HexColorPicker
            color={color}
            onPointerDownCapture={beginDrag}
            onChange={(hex) => change({ color: hex })}
          />
          <HexColorInput
            prefixed
            aria-label={custom}
            color={color}
            onChange={(hex) => change({ color: chroma(hex).hex() })}
          />
        </div>
      )}
    </div>
  );
}
