//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: TheNinoDev <schoneniklas79@gmail.com>
// SPDX-License-Identifier: MIT

import React from 'react';
import classNames from 'classnames/bind';

import * as classes from './MenuOverview.module.scss';
const cx = classNames.bind(classes);

import { useAppState, useMenuSettings } from '../../state';
import { ThemedIcon } from '../common';
import * as math from '../../../common/math';
import { computeOverviewLayout, OverviewItem } from './overview-layout';

/** The side length of the coordinate system used for the SVG sectors. */
const VIEW_BOX_SIZE = 1000;

/** The center of the coordinate system used for the SVG sectors. */
const CENTER = VIEW_BOX_SIZE / 2;

/** The minimum and maximum icon size in the coordinate system of the SVG. */
const MIN_ICON_SIZE = 12;
const MAX_ICON_SIZE = 160;

/**
 * Converts the given angle and radius of the normalized overview layout into a coordinate
 * in the coordinate system of the SVG.
 *
 * @param angle The angle in degrees. 0° is on the top.
 * @param radius The radius in the coordinate system of the SVG.
 * @returns The coordinate of the point.
 */
function toPoint(angle: number, radius: number) {
  const direction = math.getDirection(angle, radius);
  return { x: CENTER + direction.x, y: CENTER + direction.y };
}

/**
 * Small helper which rounds the given value to two decimal places. This keeps the
 * generated SVG paths short.
 *
 * @param value The value to round.
 * @returns The rounded value.
 */
function round(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Creates the SVG path of the annular sector of the given item. A small padding is
 * subtracted from the start and the end angle so that adjacent sectors are visually
 * separated.
 *
 * @param item The item for which the sector should be created.
 * @returns The SVG path of the sector.
 */
function createSectorPath(item: OverviewItem): string {
  const padding = Math.min(0.8, 0.15 * (item.endAngle - item.startAngle));
  const startAngle = item.startAngle + padding;
  const endAngle = item.endAngle - padding;
  const innerRadius = item.innerRadius * CENTER;
  const outerRadius = item.outerRadius * CENTER;
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  const outerStart = toPoint(startAngle, outerRadius);
  const outerEnd = toPoint(endAngle, outerRadius);
  const innerEnd = toPoint(endAngle, innerRadius);
  const innerStart = toPoint(startAngle, innerRadius);

  return [
    `M ${round(outerStart.x)} ${round(outerStart.y)}`,
    `A ${round(outerRadius)} ${round(outerRadius)} 0 ${largeArc} 1 ${round(outerEnd.x)} ${round(outerEnd.y)}`,
    `L ${round(innerEnd.x)} ${round(innerEnd.y)}`,
    `A ${round(innerRadius)} ${round(innerRadius)} 0 ${largeArc} 0 ${round(innerStart.x)} ${round(innerStart.y)}`,
    'Z',
  ].join(' ');
}

/**
 * Computes the position and the size of the icon of the given item. The icon is placed in
 * the center of the sector and scaled so that it fits into the sector.
 *
 * @param item The item for which the icon style should be computed.
 * @returns The CSS properties for the icon container.
 */
function createIconStyle(item: OverviewItem): React.CSSProperties {
  const midAngle = (item.startAngle + item.endAngle) / 2;
  const midRadius = ((item.innerRadius + item.outerRadius) / 2) * CENTER;
  const point = toPoint(midAngle, midRadius);

  const arcLength = midRadius * math.toRadians(item.endAngle - item.startAngle);
  const thickness = (item.outerRadius - item.innerRadius) * CENTER;
  const size = math.clamp(
    Math.min(arcLength, thickness) * 0.7,
    MIN_ICON_SIZE,
    MAX_ICON_SIZE
  );

  return {
    left: `${round(point.x / 10)}%`,
    top: `${round(point.y / 10)}%`,
    width: `${round(size / 10)}%`,
    height: `${round(size / 10)}%`,
  };
}

/**
 * This component renders the entire menu tree at once. Each nesting level is drawn in its
 * own ring around the root item. This gives a quick overview of the complete structure of
 * a menu without having to open each submenu in the menu preview. Clicking an item
 * selects it in the menu preview.
 */
export default function MenuOverview() {
  const selectedMenu = useAppState((state) => state.selectedMenu);
  const selectedChildPath = useAppState((state) => state.selectedChildPath);
  const selectChildPath = useAppState((state) => state.selectChildPath);
  const menus = useMenuSettings((state) => state.menus);

  const menu = menus[selectedMenu];

  const layout = React.useMemo(
    () => (menu ? computeOverviewLayout(menu.root) : []),
    [menu]
  );

  if (!menu) {
    return null;
  }

  // Returns true if the given item is the currently selected item in the menu preview.
  const isSelected = (item: OverviewItem) => {
    return (
      item.path.length === selectedChildPath.length &&
      item.path.every((index, index_) => index === selectedChildPath[index_])
    );
  };

  return (
    <div className={classes.overviewArea}>
      <div className={classes.overview}>
        <svg
          className={classes.sectors}
          viewBox={`0 0 ${VIEW_BOX_SIZE} ${VIEW_BOX_SIZE}`}>
          {layout.map((item) => {
            if (item.depth === 0) {
              return (
                <circle
                  key={`${item.path.join('.') || 'root'}`}
                  className={classes.sector}
                  cx={CENTER}
                  cy={CENTER}
                  r={item.outerRadius * CENTER}
                />
              );
            }

            return (
              <path
                key={`${item.path.join('.') || 'root'}`}
                className={cx({
                  sector: true,
                  submenu: item.type === 'submenu',
                  selected: isSelected(item),
                })}
                d={createSectorPath(item)}
              />
            );
          })}
        </svg>
        {layout.map((item) => (
          <button
            key={`${item.path.join('.') || 'root'}`}
            aria-label={item.name}
            className={cx({ item: true, selected: isSelected(item) })}
            data-tooltip-content={item.name}
            data-tooltip-id="main-tooltip"
            style={createIconStyle(item)}
            type="button"
            onClick={() => selectChildPath(item.path)}>
            <ThemedIcon name={item.icon} size="100%" theme={item.iconTheme} />
          </button>
        ))}
      </div>
    </div>
  );
}
