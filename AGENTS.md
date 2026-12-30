# Contributing guide for people and coding agents

Let It Die Tracker reads a save from Let It Die (Steam, Offline Edition), keeps a history of what changes and tells the player what to do today. It runs on the player's own PC.

The project is just starting and has no code yet. The commands to build, test and run it will be added here with the first version of the app.

## Rules every change must follow

- **Never modify the save or the game folder.** Open those files only for reading. They hold a player's real progress.
- **Keep the logic in the backend.** The frontend shows results and decides nothing, so each rule exists once and can be tested.
- **Drop personal data while reading a save.** Account identifiers and other players' data never reach the database, the logs or an error message.
- **Test with invented data.** Never use a real save in a test.

## Files that must never be committed

Deleting a file later does not remove it from the Git history.

- Saves and their backups: `.sav`, `.bak`
- Game files: `masters.db`, `.upk` packages and original icons
- The app's own database
- Passwords, keys and private links

`.gitignore` covers most of them, but it cannot recognize an original icon. Check `git status` before every commit.

## Where things go

| Path | What it holds |
| --- | --- |
| `src/backend` | Java and Spring Boot: reads the save, stores the history and applies the rules |
| `src/frontend` | React and TypeScript: the screens |

A folder is created when something goes in it.

## Data and licenses

- Use the sources of game data that work best for you. Say where the data comes from and follow its license.
- The code uses the MIT License. Do not copy code with a license that does not fit with it, such as GPL-3.

## Proposing a change

- Open one pull request per feature, with its tests, and leave the app working.
- Write code, comments, commits and pull requests in English.
- Say what changed, why, and how to try it.
