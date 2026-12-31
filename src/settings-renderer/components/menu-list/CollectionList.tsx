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
import classNames from 'classnames';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { TbTrash } from 'react-icons/tb';

import * as classes from './CollectionList.module.scss';

import { useAppState, useMenuSettings, useMappedCollectionProperties } from '../../state';
import { Scrollbox, ThemedIcon } from '../common';
import { ensureUniqueKeys } from '../../utils';

/** For rendering the collections, a list of these objects is created. */
type RenderedCollection = {
  /** A unique key for react. */
  key: string;

  /** The original index in the list of menu. */
  index: number;
};

/**
 * This is a vertical list of buttons, one for each configured menu collection. They can
 * be reordered via drag and drop and deleted with a little trash icon.
 *
 * In addition, there is show-all-menus button at the top, and an add-new-collection
 * button at the bottom. They are always there, even if no collection is configured.
 */
export default function CollectionList() {
  // We are not interested in all properties of the collections, but only in the name,
  // icon, and icon theme. So we use a custom hook to map the collection objects to a
  // simpler object which contains only these properties. This avoids unnecessary
  // re-renders of this component when other properties of the collections change.
  const collections = useMappedCollectionProperties((collection) => ({
    name: collection.name,
    icon: collection.icon,
    iconTheme: collection.iconTheme,
    iconStyle: collection.iconStyle,
  }));
  const editMenu = useMenuSettings((state) => state.editMenu);
  const deleteCollection = useMenuSettings((state) => state.deleteCollection);
  const addCollection = useMenuSettings((state) => state.addCollection);
  const setCollectionDetailsVisible = useAppState(
    (state) => state.setCollectionDetailsVisible
  );

  const selectedCollection = useAppState((state) => state.selectedCollection);
  const selectCollection = useAppState((state) => state.selectCollection);
  const moveCollection = useMenuSettings((state) => state.moveCollection);

  // When a collection is dragged over another collection, we store the index of that
  // collection as drop index. The dragged collection will be drawn there.
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [dropIndex, setDropIndex] = React.useState<number | null>(null);

  // Animate the addition and removal of collections.
  const [animatedList] = useAutoAnimate({ duration: 200 });

  // Let's compile a list of all collections which are about to be rendered. If one
  // collection is dragged currently around, we will have to reorder the list.
  const renderedCollections = collections.map((collection, index) => {
    const renderedCollection: RenderedCollection = {
      key: collection.name + collection.icon + collection.iconTheme,
      index: index,
    };

    return renderedCollection;
  });

  // Ensure that all keys are unique.
  ensureUniqueKeys(renderedCollections);

  // If a drag is in progress, we need to move the dragged collection to the position of
  // the collection we are currently hovering over. This is done by removing the dragged
  // collection from the list and inserting it at the position of the hovered collection.
  if (dragIndex !== null && dropIndex !== null) {
    const draggedCollection = renderedCollections.splice(dragIndex, 1)[0];
    renderedCollections.splice(dropIndex, 0, draggedCollection);
  }

  return (
    <div className={classNames(classes.collectionsList, cIsMac && classes.safeAreaTop)}>
      <Scrollbox hideScrollbar>
        <div ref={animatedList}>
          <button
            className={classNames(
              classes.collection,
              selectedCollection === -1 && classes.selected
            )}
            data-tooltip-content={
              selectedCollection === -1 ? undefined : i18next.t('settings.all-menus')
            }
            data-tooltip-id="main-tooltip"
            type="button"
            onClick={() => selectCollection(-1)}>
            <ThemedIcon name="logo-tiny.svg" theme="kando" />
          </button>
          {renderedCollections.map((collection) => (
            <button
              key={collection.key}
              draggable
              className={classNames(
                classes.collection,
                collection.index === selectedCollection && classes.selected,
                dragIndex === collection.index && classes.dragging
              )}
              data-tooltip-content={
                collection.index === selectedCollection
                  ? undefined
                  : collections[collection.index].name
              }
              data-tooltip-id="main-tooltip"
              data-tooltip-place="right"
              type="button"
              onClick={() => selectCollection(collection.index)}
              onDragEnd={() => {
                moveCollection(dragIndex, dropIndex);

                // If the selected menu was dragged, we need to update the selected index.
                if (dragIndex === selectedCollection) {
                  selectCollection(dropIndex);
                }

                // If the dragged menu was dropped on the other side of the selected menu,
                // we need to update the selected index as well.
                if (dragIndex < selectedCollection && dropIndex >= selectedCollection) {
                  selectCollection(selectedCollection - 1);
                } else if (
                  dragIndex > selectedCollection &&
                  dropIndex <= selectedCollection
                ) {
                  selectCollection(selectedCollection + 1);
                }

                setDragIndex(null);
                setDropIndex(null);
              }}
              onDragEnter={(event) => {
                if (
                  event.dataTransfer.types.includes('kando/collection-index') &&
                  dragIndex !== collection.index
                ) {
                  if (dragIndex < collection.index) {
                    setDropIndex(
                      dropIndex >= collection.index
                        ? collection.index - 1
                        : collection.index
                    );
                  } else {
                    setDropIndex(
                      dropIndex <= collection.index
                        ? collection.index + 1
                        : collection.index
                    );
                  }
                  event.preventDefault();
                } else if (event.dataTransfer.types.includes('kando/menu-index')) {
                  (event.target as HTMLElement).classList.add(classes.dropping);
                  event.preventDefault();
                }
              }}
              onDragLeave={(event) => {
                if (event.dataTransfer.types.includes('kando/menu-index')) {
                  (event.target as HTMLElement).classList.remove(classes.dropping);
                }
              }}
              onDragOver={(event) => {
                if (
                  event.dataTransfer.types.includes('kando/menu-index') ||
                  event.dataTransfer.types.includes('kando/collection-index')
                ) {
                  event.preventDefault();
                }
              }}
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  'kando/collection-index',
                  collection.index.toString()
                );
                setDragIndex(collection.index);
                setDropIndex(collection.index);
              }}
              onDrop={(event) => {
                if (event.dataTransfer.types.includes('kando/menu-index')) {
                  const menuIndex = parseInt(
                    event.dataTransfer.getData('kando/menu-index')
                  );
                  const menus = useMenuSettings.getState().menus;
                  const currentTags = menus[menuIndex]?.tags || [];
                  const collectionTags =
                    useMenuSettings.getState().collections[collection.index].tags || [];
                  const newTags = [...new Set([...currentTags, ...collectionTags])];
                  editMenu(menuIndex, (menu) => {
                    menu.tags = newTags;
                    return menu;
                  });
                  (event.target as HTMLElement).classList.remove(classes.dropping);
                }
              }}>
              <ThemedIcon
                iconStyle={collections[collection.index].iconStyle}
                name={collections[collection.index].icon}
                theme={collections[collection.index].iconTheme}
              />
              <div
                className={classes.deleteButton}
                data-tooltip-content="Delete collection"
                data-tooltip-id="main-tooltip"
                onClick={(event) => {
                  event.stopPropagation();
                  deleteCollection(collection.index);
                  selectCollection(selectedCollection - 1);
                }}>
                <TbTrash />
              </div>
            </button>
          ))}
          <button
            className={classes.collection + ' ' + classes.transparent}
            data-tooltip-content={i18next.t('settings.add-collection-tooltip')}
            data-tooltip-id="main-tooltip"
            type="button"
            onClick={() => {
              addCollection();
              selectCollection(collections.length);
              setCollectionDetailsVisible(true);
            }}>
            <ThemedIcon name="add" theme="material-symbols-rounded" />
          </button>
        </div>
      </Scrollbox>
    </div>
  );
}
