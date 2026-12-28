//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import React from 'react';
import i18next from 'i18next';
import { createPortal } from 'react-dom';
import { CSSTransition } from 'react-transition-group';
import { RiCloseLargeFill } from 'react-icons/ri';

import Headerbar from './Headerbar';
import Button from './Button';
import { FocusTrapManager } from '../../utils';

import * as classes from './Modal.module.scss';

type Props = {
  /** Whether the modal is visible. */
  isVisible: boolean;

  /** Function to call when the modal is requested to be closed. */
  onClose: () => void;

  /** Content to display inside the modal. */
  children: React.ReactNode;

  /**
   * Optional title to display in the header bar. The position of the title depends on the
   * platform:
   *
   * - On macOS, the title is displayed in the center of the header bar.
   * - On other platforms, the title is displayed on the left side of the header bar.
   */
  title?: string;

  /** Optional icon to display next to the title. */
  icon?: React.ReactNode;

  /** Reserve space for content that extends beyond the top edge of the modal. */
  marginTop?: number;

  /** Maximum width of the modal. */
  maxWidth?: number;

  /** Padding to apply to the top of the modal content. */
  paddingTop?: number;

  /** Padding to apply to the bottom of the modal content. */
  paddingBottom?: number;

  /** Padding to apply to the left side of the modal content. */
  paddingLeft?: number;

  /** Padding to apply to the right side of the modal content. */
  paddingRight?: number;
};

/**
 * A customizable modal component. When props.isVisible becomes true, the modal will be
 * faded in with a CSS transition. When it becomes false, the modal will be faded out and
 * its content will be unmounted.
 *
 * If neither an icon nor a title is provided, the header bar will not be displayed.
 *
 * @param props - The properties for the modal component.
 * @returns A modal element.
 */
export default function Modal(props: Props) {
  const modalContentRef = React.useRef(null);
  const pointerDownOnBackgroundRef = React.useRef(false);

  const { isVisible, onClose } = props;

  React.useEffect(() => {
    // If the modal is not visible, we don't need to do anything.
    if (!isVisible || !modalContentRef.current) {
      return;
    }

    // Hide on escape.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && FocusTrapManager.isTopMost(modalContentRef.current)) {
        onClose();
      }
    };

    // Get the first focusable element inside the modal when it becomes visible.
    const focusableElements = modalContentRef.current?.querySelectorAll(
      'a, button, input, textarea, select, [tabindex]:not([tabindex="-1"])'
    );
    const firstFocusableElement = focusableElements?.[0] as HTMLElement;

    // Trap focus within the modal.
    const handleFocusIn = (event: FocusEvent) => {
      if (
        modalContentRef.current &&
        FocusTrapManager.isTopMost(modalContentRef.current) &&
        !modalContentRef.current.contains(event.target as Node)
      ) {
        firstFocusableElement?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    FocusTrapManager.add(modalContentRef.current);

    const currentModalContent = modalContentRef.current;

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      FocusTrapManager.remove(currentModalContent);
    };
  }, [isVisible, onClose]);

  // Define the close button with an icon. On macOS, the close button is displayed on the
  // left side of the header bar. On other platforms, it is displayed on the right side.
  const closeButton = (
    <Button
      ariaLabel={i18next.t('settings.close')}
      icon={<RiCloseLargeFill />}
      variant="tool"
      onClick={props.onClose}
    />
  );

  // Both the title and the icon are optional. If no title is provided, only the icon will
  // be displayed. If no icon is provided, only the title will be displayed.
  const title = (
    <div className={classes.title}>
      {props.icon}
      {props.title}
    </div>
  );

  return createPortal(
    <CSSTransition
      unmountOnExit
      // The modal CSS class uses a 200ms transition when fading in and out, so we set the
      // timeout to 200ms to match this.
      classNames={{
        enter: classes.fadeEnter,
        enterDone: classes.fadeEnterDone,
      }}
      in={props.isVisible}
      nodeRef={modalContentRef}
      timeout={200}>
      <div
        ref={modalContentRef}
        className={classes.modalBackground}
        onClick={(event) => {
          // Ensure that the click was on the background and the pointer down also started on the background.
          if (
            pointerDownOnBackgroundRef.current &&
            event.target === modalContentRef.current
          ) {
            props.onClose();
          }
        }}
        onPointerDown={(event) => {
          // Set the flag if the pointer down occurred on the background.
          pointerDownOnBackgroundRef.current = event.target === modalContentRef.current;
        }}>
        <div
          className={classes.modal}
          style={{ maxWidth: props.maxWidth, marginTop: props.marginTop }}>
          {props.title || props.icon ? (
            <Headerbar
              center={cIsMac ? title : null}
              left={cIsMac ? closeButton : title}
              // The macOS header bar has no padding on the left side as there is the close
              // button. On other platforms, there is some padding on the left side as there
              // is the title.
              paddingLeft={cIsMac ? 5 : 15}
              paddingRight={cIsMac ? 15 : 5}
              right={!cIsMac ? closeButton : null}
            />
          ) : null}
          <div
            className={classes.content}
            style={{
              paddingTop: props.paddingTop,
              paddingBottom: props.paddingBottom,
              paddingLeft: props.paddingLeft,
              paddingRight: props.paddingRight,
            }}>
            {props.children}
          </div>
        </div>
      </div>
    </CSSTransition>,
    document.body
  );
}
