# Repositories

- **Spec**: [tests/repositories.spec.ts](../tests/repositories.spec.ts)
- **Actors**: the seed administrator (reads and creates only), throwaway accounts
- **Given**: the worker has found the folders of [fixtures/repos.sh](../fixtures/repos.sh), ten that can be added and
  six that cannot

The journeys run once every other spec has ended, one after another, and each leaves no repository behind.

## Scenario: a regular user's first visit says whom to ask, and offers nothing to change

1. A new person signs in.
   - *Expected*: Home offers nothing to add.
2. They open Repositories from the sidebar.
   - *Expected*: "No repository has been added yet. Ask an administrator to add one.", and no "Add repository" button.
3. They jump to Repositories with the command search.
   - *Expected*: the same page.

## Scenario: an administrator's first visit leads from Home to the folders, each refused one with its reason

1. The administrator follows "Add repositories" from Home.
   - *Expected*: the empty list says to use "Add repository".
2. They open "Add repository".
   - *Expected*: the ten folders that can be added come first; each of the other six says in words why it cannot.
3. They press "Add" without choosing.
   - *Expected*: "Choose a folder".
4. They press Escape.
   - *Expected*: the dialog closes, and the focus is back on "Add repository".

## Scenario: an administrator adds a repository, and everyone can read it

1. The administrator chooses a folder, names it with spaces around the name, and adds it.
   - *Expected*: "Repository added", and the list shows the name and the folder.
2. They open "Add repository" again.
   - *Expected*: the folder is under "Already added" and cannot be chosen.
3. A regular user opens the list and then the repository.
   - *Expected*: no row actions; the repository's page shows the folder and offers no "Source links", with
     "Repositories" marked in the sidebar.

## Scenario: a name or a folder that is already used is refused on its field

1. The administrator names a folder with a character that cannot be seen.
   - *Expected*: the name is refused on the form, and nothing is sent.
2. They give it a name that is taken.
   - *Expected*: "Another repository has this name." on the name.
3. They choose a folder that someone else adds while the dialog is open, and add it.
   - *Expected*: "This folder has already been added." on the folders, and the folder moves to "Already added".

## Scenario: once every folder that can be added is added, the dialog says so

1. With all ten folders added, the administrator opens "Add repository".
   - *Expected*: it says that every folder that can be added has been added, lists the ten as added and the six refused
     with their reasons, and offers nothing to send.

## Scenario: an administrator renames a repository by keyboard

1. The administrator opens a row's menu with Enter.
   - *Expected*: "Rename" is focused; Enter opens the dialog with the name in the focused field.
2. They enter the name of another repository.
   - *Expected*: "Another repository has this name." on the name.
3. They enter a new name.
   - *Expected*: "Repository renamed", and the list shows the new name.

## Scenario: an administrator removes a repository, whose page then says it is gone

1. The administrator picks "Remove" in a row's menu.
   - *Expected*: a confirmation that says the folder and its files stay.
2. They confirm.
   - *Expected*: "Repository removed", and the row is gone.
3. They open the removed repository's address.
   - *Expected*: "This repository no longer exists.", with a way back. The folder can be added again.

## Scenario: a repository that someone else removed is reported as gone

1. The administrator has the rename dialog open while the repository is removed elsewhere. They save.
   - *Expected*: "This repository no longer exists.", and the list behind no longer has the row.

## Scenario: a repository whose first index failed says so where its code would be listed

1. An administrator adds a repository in which nothing is committed, and reads the list.
   - *Expected*: its first index is queued with it and fails, and the row says "Failed".
2. They open the repository's elements.
   - *Expected*: "The last index failed", "There are no results to show yet.", no table, and "Elements" marked among the
     repository's pages.
3. They go on to its files.
   - *Expected*: the same, with no table.

## Scenario: an administrator says where a repository's source is shown, and switches the links off

1. The administrator opens an indexed repository whose `origin` is on GitHub, with a user name and a secret in it.
   - *Expected*: the address without either, "detected from the origin remote", and a link to the indexed commit there.
2. They open "Source links", choose another address and enter one with a user name and a password.
   - *Expected*: what was detected is shown, the field starts with it, the host the links will lead to stands under it,
     and the address with a password is refused on the field.
3. They enter an address without one, choose GitLab and save.
   - *Expected*: its host under the field before the save, then "Source links saved", the focus back on the button, the new address "set by an administrator", and the
     commit's link written as GitLab writes it.
4. In the list, they switch the links off from the row's menu and open the repository.
   - *Expected*: "Switched off", the commit id with no link.
5. They choose the detected address again.
   - *Expected*: the link to GitHub is back.

No link is followed.

## Scenario: the repository pages pass axe in the <scheme> scheme

1. An administrator opens the list, a row's menu, the rename and remove dialogs, the dialog that adds one, with a folder
   already added, a repository's page and its source links, in each colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
