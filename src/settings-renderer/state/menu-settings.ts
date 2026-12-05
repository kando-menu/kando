//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { useRef } from 'react';
import { create } from 'zustand';
import { current, produce } from 'immer';
import { temporal } from 'zundo';
import lodash from 'lodash';

import {
  MenuSettings,
  MENU_SETTINGS_SCHEMA,
  MenuCollection,
  Menu,
  MenuItem,
  SubmenuMenuItem,
  RootMenuItem,
} from '../../common';

// The menu settings state object allows access, modification, and change notification of
// the settings stored in the user's menus.json. It uses a temporal store. That means that
// every modification to the state is stored in a history stack. The user can undo and
// redo these changes.

/** These actions can be performed on the menu state. */
type MenuStateActions = {
  /**
   * Appends a new menu to the list of menus. The given tags are given to the new menu.
   *
   * @param tags The tags of the new menu.
   */
  addMenu: (tags: string[]) => void;

  /**
   * Moves a menu from one position to another.
   *
   * @param from The index of the menu to move.
   * @param to The index to move the menu to.
   */
  moveMenu: (from: number, to: number) => void;

  /**
   * Deletes a menu from the list of menus.
   *
   * @param index The index of the menu to delete.
   */
  deleteMenu: (index: number) => void;

  /**
   * Duplicates a menu at the given index. The new menu is inserted after the original
   * one.
   *
   * @param index The index of the menu to duplicate.
   */
  duplicateMenu: (index: number) => void;

  /**
   * Edits the menu at the given index. The callback is called with the menu object and
   * should return the modified menu object.
   *
   * @param index The index of the menu to edit.
   * @param callback The callback to call with the menu object.
   */
  editMenu: (index: number, callback: (menu: Menu) => Menu) => void;

  /**
   * Edits a specific menu item. The callback is called with the menu item object and
   * should return the modified menu item object.
   *
   * @param menuIndex The index of the menu to edit.
   * @param itemPath The path to the item to edit. This is a list of indices that
   *   represent the path to the item.
   * @param callback The callback to call with the menu item object.
   */
  editMenuItem: (
    menuIndex: number,
    itemPath: number[],
    callback: (item: MenuItem) => MenuItem
  ) => void;

  /**
   * Deletes a menu item. The item is identified by its path in the menu tree.
   *
   * @param menuIndex The index of the menu to delete the item from.
   * @param itemPath The path to the item to delete. This is a list of indices that
   *   represent the path to the item.
   */
  deleteMenuItem: (menuIndex: number, itemPath: number[]) => void;

  /**
   * Duplicates a menu item. The item is identified by its path in the menu tree.
   *
   * @param menuIndex The index of the menu to duplicate the item from.
   * @param itemPath The path to the item to duplicate. This is a list of indices that
   *   represent the path to the item.
   */
  duplicateMenuItem: (menuIndex: number, itemPath: number[]) => void;

  /**
   * Moves a menu item from one position to another. The item is identified by its path in
   * the menu tree. The target position is given by the menu index and the path to the
   * item in the target menu. If either the source or target location is not valid, a
   * warning is printed and nothing is moved.
   *
   * If the source and target menu are the same, the indices in the paths both refer to
   * submenu indices as if no item was removed or inserted yet.
   *
   * @param fromMenuIndex The index of the menu to move the item from.
   * @param fromPath The path to the item to move. This is a list of indices that
   *   represent the path to the item. All indices except the last one have to address
   *   submenus. As the root menu item can not be dragged, this should never be empty.
   * @param toMenuIndex The index of the menu to move the item to. Can be the same as
   *   fromMenuIndex.
   * @param toPath The path to the item to move to. The last index will be the position
   *   where the item is inserted into the submenu indicated by the last-but-one index. If
   *   this path contains only one index, the item is inserted into the root menu at the
   *   given position. The last index in the path can also be -1, which means that the
   *   item is inserted at the end of the children array of the submenu.
   * @returns
   */
  moveMenuItem: (
    fromMenuIndex: number,
    fromPath: number[],
    toMenuIndex: number,
    toPath: number[]
  ) => void;

  /** Appends a new collection to the list of collections. */
  addCollection: () => void;

  /**
   * Moves a collection from one position to another.
   *
   * @param from The index of the collection to move.
   * @param to The index to move the collection to.
   */
  moveCollection: (from: number, to: number) => void;

  /**
   * Deletes a collection from the list of collections.
   *
   * @param index The index of the collection to delete.
   */
  deleteCollection: (index: number) => void;

  /**
   * Edits the collection at the given index. The callback is called with the collection
   * object and should return the modified collection object.
   *
   * @param index The index of the collection to edit.
   * @param callback The callback to call with the collection object.
   */
  editCollection: (
    index: number,
    callback: (collection: MenuCollection) => MenuCollection
  ) => void;
};

/**
 * Use this hook to access one of the actions above or a slice which will be triggered
 * whenever something changes in the collections or menus. If you are only interested in a
 * subset of the properties of all menus, use the useMappedMenuProperties hook defined
 * below instead.
 */
export const useMenuSettings = create<MenuSettings & MenuStateActions>()(
  temporal(
    (set) => ({
      ...MENU_SETTINGS_SCHEMA.parse({}),

      addMenu: (tags: string[]) =>
        set(
          produce((state) => {
            const newMenu: Menu = {
              shortcut: '',
              shortcutID: '',
              useFixedPosition: false,
              fixedMenuPosition: { x: 0.5, y: 0.5 },
              anchored: false,
              hoverMode: false,
              tags,
              root: {
                type: 'root',
                name: 'New Menu',
                icon: 'apps',
                iconTheme: 'material-symbols-rounded',
                activateWorkflow: {
                  quickSelectKey: 'Backspace',
                  actions: [
                    {
                      type: 'close-menu',
                    },
                  ],
                },
                children: [],
              },
            };
            state.menus.push(newMenu);
          })
        ),

      moveMenu: (from: number, to: number) => {
        if (from === to) {
          return;
        }

        set(
          produce((state) => {
            if (
              from < 0 ||
              from >= state.menus.length ||
              to < 0 ||
              to >= state.menus.length
            ) {
              return;
            }

            const [item] = state.menus.splice(from, 1);
            state.menus.splice(to, 0, item);
          })
        );
      },

      deleteMenu: (index: number) =>
        set((state) => ({
          menus: state.menus.filter((_, index_) => index_ !== index),
        })),

      duplicateMenu: (index: number) =>
        set((state) => ({
          menus: [
            ...state.menus.slice(0, index + 1),
            lodash.cloneDeep(state.menus[index]),
            ...state.menus.slice(index + 1),
          ],
        })),

      editMenu: (index: number, callback: (menu: Menu) => Menu) =>
        set(
          produce((state) => {
            state.menus[index] = callback(state.menus[index]);
          })
        ),

      editMenuItem: (
        menuIndex: number,
        itemPath: number[],
        callback: (item: MenuItem) => MenuItem
      ) =>
        set(
          produce((state) => {
            const { parent, item } = getMenuItem(state.menus[menuIndex].root, itemPath);
            const updatedItem = callback(item);

            if (item.type !== updatedItem.type) {
              console.warn(
                'Changing the type of a menu item is not supported. This may lead to unexpected behavior.'
              );
              return;
            }

            // If the parent is null, we are editing the root item.
            if (updatedItem.type === 'root') {
              state.menus[menuIndex].root = updatedItem;
            } else {
              parent.children[itemPath[itemPath.length - 1]] = updatedItem;
            }
          })
        ),

      deleteMenuItem: (menuIndex: number, itemPath: number[]) =>
        set(
          produce((state) => {
            const { parent } = getMenuItem(state.menus[menuIndex].root, itemPath);

            // If the parent is null, we are attempting to delete the root item. This
            // should not happen for now.
            if (parent === null) {
              console.warn(
                'Deleting the root item is not supported. This should not happen.'
              );
              return;
            } else {
              parent.children.splice(itemPath[itemPath.length - 1], 1);
            }
          })
        ),

      duplicateMenuItem: (menuIndex: number, itemPath: number[]) =>
        set(
          produce((state) => {
            const { parent, item } = getMenuItem(state.menus[menuIndex].root, itemPath);

            if (item.type === 'root') {
              console.warn(
                'Duplicating the root item is not supported. This should not happen.'
              );
            } else {
              parent.children.splice(
                itemPath[itemPath.length - 1],
                0,
                lodash.cloneDeep(current(item))
              );
            }
          })
        ),

      moveMenuItem: (
        fromMenuIndex: number,
        fromPath: number[],
        toMenuIndex: number,
        toPath: number[]
      ) =>
        set(
          produce((state) => {
            const fromMenu = state.menus[fromMenuIndex];
            const toMenu = state.menus[toMenuIndex];

            const {
              item: fromItem,
              index: fromIndex,
              parent: fromParent,
            } = getMenuItem(fromMenu.root, fromPath);

            if (fromItem.type === 'root') {
              console.warn(
                'Moving the root item is not supported. This should not happen.'
              );
              return;
            }

            const toSubmenuPath = toPath.slice(0, toPath.length - 1);
            let toIndex = toPath[toPath.length - 1];
            const toSubmenu = getMenuItem(toMenu.root, toSubmenuPath)
              .item as SubmenuMenuItem;

            // If the last index is -1, we want to insert the item at the end of the
            // children array of the submenu.
            if (toIndex === -1) {
              toIndex = toSubmenu.children.length;
            }

            // Check if the source and target menus exist.
            if (!fromItem || !fromParent || !toSubmenu) {
              console.warn('Invalid source or target menu. Cannot move item.');
              return;
            }

            fromParent.children.splice(fromIndex, 1);
            toSubmenu.children.splice(toIndex, 0, fromItem);
          })
        ),

      addCollection: () =>
        set(
          produce((state) => {
            const newCollection: MenuCollection = {
              name: 'New Collection',
              icon: 'sell',
              iconTheme: 'material-symbols-rounded',
              tags: [],
            };
            state.collections.push(newCollection);
          })
        ),

      moveCollection: (from: number, to: number) => {
        if (from === to) {
          return;
        }

        set(
          produce((state) => {
            if (
              from < 0 ||
              from >= state.collections.length ||
              to < 0 ||
              to >= state.collections.length
            ) {
              return;
            }
            const [item] = state.collections.splice(from, 1);
            state.collections.splice(to, 0, item);
          })
        );
      },

      deleteCollection: (index: number) =>
        set((state) => ({
          collections: state.collections.filter((_, index_) => index_ !== index),
        })),

      editCollection: (
        index: number,
        callback: (collection: MenuCollection) => MenuCollection
      ) =>
        set(
          produce((state) => {
            state.collections[index] = callback(state.collections[index]);
          })
        ),
    }),
    {
      equality: lodash.isEqual,
    }
  )
);

/**
 * Helper hook that can reduce unnecessary re-renders when you are only interested in a
 * subset of the properties of the menus. For instance, if you only want to display the
 * names of the menus, you can use this hook to map the menus to their names and only
 * re-render when the names change.
 *
 * @param mapFunction - Mapping function to extract relevant properties from each menu.
 */
export function useMappedMenuProperties<U>(mapFunction: (menu: Menu) => U): U[] {
  const lastMenusRef = useRef<Menu[]>([]);
  const lastMappedRef = useRef<U[]>([]);
  return useMenuSettings((state) => {
    const changed =
      state.menus.length !== lastMenusRef.current.length ||
      state.menus.some(
        (item, index) => !lodash.isEqual(mapFunction(item), lastMappedRef.current[index])
      );

    if (!changed) {
      return lastMappedRef.current;
    }

    lastMenusRef.current = state.menus;
    lastMappedRef.current = state.menus.map(mapFunction);

    return lastMappedRef.current;
  });
}

/**
 * Helper hook that can reduce unnecessary re-renders when you are only interested in a
 * subset of the properties of the collections. For instance, if you only want to display
 * the names of the collections, you can use this hook to map the collections to their
 * names and only re-render when the names change.
 *
 * @param mapFunction - Mapping function to extract relevant properties from each
 *   collection.
 */
export function useMappedCollectionProperties<U>(
  mapFunction: (menu: MenuCollection) => U
): U[] {
  const lastCollectionsRef = useRef<MenuCollection[]>([]);
  const lastMappedRef = useRef<U[]>([]);
  return useMenuSettings((state) => {
    const changed =
      state.collections.length !== lastCollectionsRef.current.length ||
      state.collections.some(
        (item, index) => !lodash.isEqual(mapFunction(item), lastMappedRef.current[index])
      );

    if (!changed) {
      return lastMappedRef.current;
    }

    lastCollectionsRef.current = state.collections;
    lastMappedRef.current = state.collections.map(mapFunction);

    return lastMappedRef.current;
  });
}

// Some internal helpers -----------------------------------------------------------------

/**
 * This function returns the menu item at the given path. The path is a list of indices.
 *
 * @param root The root menu item.
 * @param itemPath The path to the item. This is a list of indices that represent the path
 *   to the item.
 * @returns The item, its index among its siblings, and its parent. If the itemPath is
 *   empty, the root item is returned and both index and parent are null.
 */
function getMenuItem(
  root: RootMenuItem,
  itemPath: number[]
): {
  item: MenuItem;
  index: number | null;
  parent: SubmenuMenuItem | RootMenuItem | null;
} {
  let item: MenuItem = root;
  let index = null;
  let parent: RootMenuItem | SubmenuMenuItem | null = null;

  for (let index_ = 0; index_ < itemPath.length; index_++) {
    parent = item as SubmenuMenuItem;
    index = itemPath[index_];
    item = parent.children[index];
  }

  // If the parent was not changed above, we are editing the root item.
  return { item, index, parent };
}
