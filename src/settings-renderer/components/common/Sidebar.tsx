//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import React from 'react';

import * as classes from './Sidebar.module.scss';

type Props = {
  /** Position of the sidebar, either 'left' or 'right'. */
  readonly position: 'left' | 'right';

  /** The direction of the main axis. */
  readonly mainDirection: 'row' | 'column';

  /** Content to display in the main area of the sidebar. */
  readonly children: React.ReactNode;

  /** The width restored from the machine-local settings window state. */
  readonly initialWidth?: number;

  /** Called after the user has finished resizing the sidebar. */
  readonly onWidthChanged?: (width: number) => void;
};

/**
 * A customizable sidebar component. It features a resizer that allows the user to change
 * the width of the sidebar. The position of the resizer depends on the position of the
 * sidebar: If the sidebar is on the left, the resizer is on the right and vice versa.
 *
 * @param props - The properties for the sidebar component.
 * @returns A sidebar element.
 */
export default function Sidebar(props: Props) {
  const resizerRef = React.useRef<HTMLDivElement>(null);
  const sidebarRef = React.useRef<HTMLDivElement>(null);
  const { position, onWidthChanged } = props;

  React.useEffect(() => {
    // Function to handle the resizing of the sidebar.
    const resize = (event: MouseEvent) => {
      if (position === 'left') {
        sidebarRef.current.style.width = event.clientX + 'px';
      } else {
        sidebarRef.current.style.width = window.innerWidth - event.clientX + 'px';
      }
    };

    // Function to stop the resizing process. This is called when the user releases the
    // mouse button.
    const stopResize = () => {
      document.removeEventListener('mousemove', resize);
      document.removeEventListener('mouseup', stopResize);
      document.body.style.cursor = '';

      if (sidebarRef.current) {
        onWidthChanged?.(sidebarRef.current.getBoundingClientRect().width);
      }
    };

    const startResize = () => {
      document.addEventListener('mousemove', resize);
      document.addEventListener('mouseup', stopResize);
      document.body.style.cursor = 'col-resize';
    };

    const resizerElement = resizerRef.current;
    resizerElement?.addEventListener('mousedown', startResize);

    return () => {
      resizerElement?.removeEventListener('mousedown', startResize);
      document.removeEventListener('mousemove', resize);
      document.removeEventListener('mouseup', stopResize);
      document.body.style.cursor = '';
    };
  }, [position, onWidthChanged]);

  const positionClass = props.position === 'left' ? classes.left : classes.right;
  const directionClass = props.mainDirection === 'row' ? classes.row : classes.column;
  const resizerClass = classes.resizer + ' ' + positionClass;

  return (
    <>
      {/* Render the resizer on the left if the sidebar is on the right. */}
      {props.position === 'right' && <div ref={resizerRef} className={resizerClass} />}
      <div
        ref={sidebarRef}
        className={classes.sidebar + ' ' + directionClass}
        style={{ width: props.initialWidth }}>
        {props.children}
      </div>
      {/* Render the resizer on the right if the sidebar is on the left. */}
      {props.position === 'left' && <div ref={resizerRef} className={resizerClass} />}
    </>
  );
}
