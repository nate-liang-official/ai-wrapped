# AI Wrapped

**Turn a year of AI chats and agent work into a small world you can walk through.** It runs on your own computer, from your own exports, and nothing is uploaded.

Created by [@nate.liang.official](https://www.instagram.com/nate.liang.official/).

![A floating isometric city under the title AI Wrapped](docs/images/landing.jpg)

| | |
|---|---|
| ![A terrace of glowing tiles showing prompts exchanged](docs/images/prompts.jpg) | ![Towers sized by share of prompts](docs/images/platforms.jpg) |
| ![Five districts for the top five subjects](docs/images/topics.jpg) | ![A clock tower showing agent minutes](docs/images/minutes.jpg) |
| ![A ring of 24 pillars showing the busiest hour](docs/images/clock.jpg) | ![Every island gathered into one city](docs/images/finale.jpg) |

*Every picture here uses the built-in demo, which follows a fictional person.*

## What you get

- Up to 25 animated scenes, built from ChatGPT, Claude, Claude Code and Codex history
- A receipt behind every number, showing how it was counted
- A 9:16 capture mode for screen recording, plus share cards you can save as images
- Layouts for desktop and phone, keyboard and touch controls, and a reduced motion mode

## Make your own

You need a laptop, a browser and about ten minutes. Most of the wait is for your export to arrive.

### 1. Ask for your exports

- **ChatGPT:** Settings, Data Controls, Export Data
- **Claude:** Settings, Privacy, Export data

Each service sends a download link. [Detailed steps for every source](docs/EXPORTS.md)

You can carry on while you wait, because the demo needs no files.

### 2. Install Node.js

Get the LTS version from [nodejs.org](https://nodejs.org). To check that it worked, open Terminal (Mac, Linux) or PowerShell (Windows) and run:

```sh
node --version
```

You need 20.19 or newer.

### 3. Download this project

With git:

```sh
git clone https://github.com/nate-liang-official/ai-wrapped.git
cd ai-wrapped
```

Without git: choose **Code**, then **Download ZIP** at the top of this page. Unzip it, type `cd ` in your terminal, drag the folder in and press Enter.

### 4. Install and try the demo

```sh
npm install
npm run dev
```

Your browser opens the app. Choose **Explore demo** to see the whole story. Press Ctrl+C in the terminal when you want to stop.

### 5. Add your own year

Pick whichever way suits you.

**In the browser.** Choose **Create my recap**, then **Choose a folder** and select the folder that holds your exports. You can also drop files in. Review what was found and choose **Build my recap**.

![The page for adding exports, with buttons for files and folders](docs/images/setup.jpg)

**From the terminal.** Copy your export ZIPs into the `my-exports` folder and run:

```sh
npm run wrap
```

This writes a page to `my-recap/index.html` and opens it. You can open that page again any time without the terminal. Your exports can also stay where they are:

```sh
npm run wrap -- --folder "~/Downloads/my exports" --name Robin
```

ZIP files can stay zipped. A large export is fine, because photos and attachments are skipped.

### 6. Make it look like you

Open [`wrapped.config.ts`](wrapped.config.ts) to change the title, year, name and colors. [The customizing guide](docs/CUSTOMIZE.md) shows how to go further, up to building your own scenes.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Opens the app |
| `npm run wrap` | Builds your recap page from `my-exports` |
| `npm run wrap -- --help` | Lists every option |
| `npm run check-exports` | Prints your totals and builds nothing |
| `npm run build` | Makes a static site in `dist` |
| `npm test` | Runs the unit and fixture tests |
| `npm run test:e2e` | Runs the browser tests |
| `npm run check:private` | Looks for personal files before you push |

## Watching and sharing

- **Move around:** arrow keys, Space, swipes, or taps near the edges
- **Check a number:** the receipt button at the bottom left
- **Record a video:** open the menu and choose **Capture mode, 9:16**. Press H to hide the controls.
- **Save a card:** choose **Share card** on the last scene. Spending and your name are off by default.

## Your privacy

- Files are read on your computer. There is no server, account, API key or analytics.
- The built page carries a security policy that blocks requests to other sites.
- `my-exports` and `my-recap` are ignored by git, along with ZIPs and log files.
- `npm run wrap` leaves out your titles, phrases and prompts. The page still holds your totals, including any spending, so look through it before you share it.

**If you fork this:** forks of a public repository are public. Keep your exports in `my-exports`, and turn on the commit guard once with `npm run hooks`. It stops a commit that contains an export or a finished recap.

## Questions

<details><summary><b>npm: command not found</b></summary>

Node.js is missing, or the terminal was open while you installed it. Install it from nodejs.org, then open a new terminal window.
</details>

<details><summary><b>No exports found</b></summary>

Check that the ZIP is directly inside `my-exports`, or pass its folder with `--folder`. Put quotes around a path that contains spaces.
</details>

<details><summary><b>Nothing in these files falls in this year</b></summary>

Your export covers other years. The message lists them. Choose one with `npm run wrap -- --year 2025`.
</details>

<details><summary><b>Some scenes are missing</b></summary>

A scene appears only when your files support it. Agent time, credits and spending need records that many exports leave out. [How each number is counted](docs/METRICS.md)
</details>

<details><summary><b>The totals look low</b></summary>

Exports leave out deleted chats, and ChatGPT exports leave out most tool activity. Add every part of a Claude export, because it can arrive as several ZIPs.
</details>

<details><summary><b>It feels slow, or the 3D view is missing</b></summary>

Turn off **Motion** in the story menu. Browsers without WebGL get a still version of the same world.
</details>

## Contributing

Ideas, fixes and support for more services are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please never attach a real export to an issue.

## Credits and license

Created by [@nate.liang.official](https://www.instagram.com/nate.liang.official/). Released under the [MIT License](LICENSE), so you can use it, change it and share it as long as you keep the copyright notice.

Built with React, Three.js, React Three Fiber, Vite, Zod and zip.js. The typefaces are Marcellus and Instrument Sans, both under the SIL Open Font License.

This project has no affiliation with OpenAI, Anthropic or Google. ChatGPT, Claude, Codex and Gemini are trademarks of their owners.
