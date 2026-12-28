// SPDX-FileCopyrightText: Kando contributors
// SPDX-License-Identifier: MIT

import React from 'react';
import i18next from 'i18next';
import chroma from 'chroma-js';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import { TbPalette, TbRestore, TbX } from 'react-icons/tb';

import { clamp } from '../../../common/math';
import type { IconStyle } from '../../../common';
import { IconThemeRegistry } from '../../../common/icon-themes/icon-theme-registry';
import { Button, Popover, ThemedIcon } from '.';
import * as classes from './IconChooserButton.module.scss';

type Props = {
  readonly icon: string;
  readonly theme: string;
  readonly iconStyle?: IconStyle;
  readonly onClose: () => void;
  readonly onChange: (style?: IconStyle) => void;
};

const swatches = [
  '#ff6b80',
  '#ffb55e',
  '#ffda6a',
  '#80d780',
  '#48cec1',
  '#5cbcff',
  '#768bff',
  '#b397ff',
  '#f58dc2',
];

/** Edits the selected artwork independently of the theme being browsed in the grid. */
export default function IconStyleEditor(props: Props) {
  const [showPicker, setShowPicker] = React.useState(false);

  // Preview drags locally so a single gesture only adds one entry to the undo stack.
  const [draft, setDraft] = React.useState<IconStyle>();
  const dragRef = React.useRef<{ x: number; y: number }>(null);
  const style = draft ?? props.iconStyle ?? {};
  const { scale = 100, offsetX = 0, offsetY = 0, color } = style;
  const supportsBrand = props.theme === 'simple-icons';
  const customColor = color?.startsWith('#') ? color : undefined;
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
  const close = i18next.t('settings.close');
  const colorButton = (label: string, value?: 'brand') => (
    <button
      aria-pressed={color === value}
      className={classes.colorMode}
      type="button"
      onClick={() => commit({ ...style, color: value })}>
      {label}
    </button>
  );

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
      <div
        className={classes.actions}
        style={{ flexDirection: cIsMac ? 'row' : 'row-reverse' }}>
        <Button ariaLabel={close} icon={<TbX />} variant="tool" onClick={props.onClose} />
        <Button
          ariaLabel={reset}
          icon={<TbRestore />}
          isDisabled={!props.iconStyle}
          tooltip={reset}
          variant="tool"
          onClick={() => props.onChange(undefined)}
        />
      </div>
      <div className={classes.sliders}>
        {slider(i18next.t('settings.icon-picker-dialog.size'), 'scale', scale)}
        {slider(i18next.t('settings.icon-picker-dialog.offset-x'), 'offsetX', offsetX)}
        {slider(i18next.t('settings.icon-picker-dialog.offset-y'), 'offsetY', offsetY)}
      </div>
      {canTint && (
        <div className={classes.colors}>
          {colorButton(i18next.t('settings.icon-picker-dialog.theme-color'))}
          {supportsBrand &&
            colorButton(i18next.t('settings.icon-picker-dialog.brand-color'), 'brand')}
          <div className={classes.swatches}>
            {swatches.map((hex) => (
              <button
                key={hex}
                aria-label={hex}
                aria-pressed={color === hex}
                style={{ backgroundColor: hex }}
                type="button"
                onClick={() => change({ color: hex })}
              />
            ))}
          </div>
          <Popover
            content={
              <div className={classes.picker}>
                <HexColorPicker
                  color={customColor ?? '#4080ff'}
                  onPointerDownCapture={beginDrag}
                  onChange={(hex) => change({ color: hex })}
                />
                <HexColorInput
                  prefixed
                  aria-label={custom}
                  color={customColor ?? '#4080ff'}
                  onChange={(hex) => change({ color: chroma(hex).hex() })}
                />
              </div>
            }
            isVisible={showPicker}
            position="bottom"
            onClose={() => setShowPicker(false)}>
            <button
              aria-label={custom}
              aria-expanded={showPicker}
              className={classes.colorMode}
              type="button"
              onClick={() => setShowPicker(!showPicker)}>
              {customColor ? (
                <span
                  className={classes.sample}
                  style={{ backgroundColor: customColor }}
                />
              ) : (
                <TbPalette />
              )}
              {customColor ?? custom}
            </button>
          </Popover>
        </div>
      )}
    </div>
  );
}
