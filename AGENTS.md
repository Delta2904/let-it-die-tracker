# Contributing guide for people and coding agents

Let It Die Tracker reads a save from Let It Die (Steam, Offline Edition), keeps a history of what changes and tells the player what to do today. It runs entirely in the player's browser, without a server or accounts. The history is stored in that browser.

The project is just starting: for now the page opens a save, shows a short summary and remembers the last save.

## Commands

You need [Node.js](https://nodejs.org) 26 or later. Run `npm install` once after cloning; it puts every dependency inside the project, in `node_modules/`.

| Command | What it does |
|---|---|
| `npm run dev` | Opens the app at http://localhost:5173 and reloads it on every change |
| `npm test` | Runs all the tests |
| `npm run build` | Checks the types and builds the final page in `dist/` |

## Where things go

- `src/` holds the code, with each test next to the file it checks. Files ending in `.test` are tests; files ending in `.testHelper` hold code that only the tests use.
- `src/styles.css` holds the colors and fonts.
- `public/` holds files that are published as they are, such as the fonts and their licenses.
- `index.html` is the page that loads the code.
- `package.json` lists the dependencies and the commands, and is the only place where the app version is written. A test checks that the page shows it, so update that test when the version changes.

## Rules every change must follow

- **Never modify the save or the game's files.** Only read the files the player picks. They hold real progress.
- **Never send the player's files anywhere.** They are read in the browser and stay on that computer.
- **Keep the rules apart from the screens.** Rules are plain TypeScript functions and screens only show their results, so each rule exists once and can be tested.
- **Drop personal data while reading a save.** Account identifiers and other players' data never reach the stored history, the logs or an error message.
- **Test with invented data.** Never use a real save in a test.

## Files that must never be committed

Deleting a file later does not remove it from the Git history.

- Saves and their backups: `.sav`, `.bak`
- Game files: `masters.db`, `.upk` packages and original icons
- Passwords, keys and private links

`.gitignore` covers most of them, but it cannot recognize an original icon. Check `git status` before every commit.

## Data and licenses

- Use the sources of game data that work best for you. Say where the data comes from and follow its license.
- The code uses the MIT License. Do not copy code with a license that does not fit with it, such as GPL-3.

## Proposing a change

- Open one pull request per feature, with its tests, and leave the app working.
- Write code, comments, commits and pull requests in English.
- Say what changed, why, and how to try it.
