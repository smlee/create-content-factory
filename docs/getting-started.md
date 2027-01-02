# Set it up

About 15 minutes, most of it spent finding posts you wrote yourself.

## Get your computer ready

You need a Mac, Linux, or Windows with WSL.

**On Windows, install WSL first.** Open PowerShell as an administrator, run this, then restart. After that, do everything else in the Ubuntu window.

```text
wsl --install
```

**Install Node.js 18 or newer** from [nodejs.org](https://nodejs.org). To check it:

```sh
node --version
```

## Install one AI

You need one. It runs on the plan you already pay for, so there is no key to add. If you already use one of these in a terminal, skip this step.

| AI | Install on Mac, Linux or WSL | Sign in |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/setup) | `curl -fsSL https://claude.ai/install.sh \| bash` | Run `claude`. It needs a paid plan |
| [Codex](https://github.com/openai/codex) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` | Run `codex`, then choose Sign in with ChatGPT |
| [Grok](https://docs.grok.com/build/overview) | `curl -fsSL https://x.ai/cli/unified/install.sh \| bash` | Run `grok` |
| [Antigravity](https://antigravity.google/docs) | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` | Run `agy login` |
| [OpenCode](https://opencode.ai/docs/) | `curl -fsSL https://opencode.ai/v2/install \| bash` | Run `opencode`, then type `/connect` |

These commands come from each company and can change, so check the linked page if one fails.

**Which one?** Any of them can write. With two, one writes and the other checks. Grok can also search X itself and read your X numbers, so it's the best second one if you post there.

## Create your workspace

```sh
npx create-content-factory
```

Setup asks a few questions. The first three are needed. Press Tab to skip the rest and add them later.

| Question | What to put |
|---|---|
| Folder | Where your work is kept, as plain files. The suggested name is fine |
| Subjects | Two to six things you post about. Every draft has to fit one |
| Platforms | X, LinkedIn, Threads, Instagram, or any mix |
| Reader | One line about who you write for, like "People about to go freelance" |
| First topic | Something a person asked you lately |
| Voice | A file with posts you wrote yourself, with `---` between them |
| Your notes | A folder where it can look for true stories |
| Every day | When it should look for trends and write your drafts, like 08:00. It runs while the dashboard is open and uses your AI plan. Leave it empty to start it yourself |

![Setup asking what you post about, with a preview of a first draft beside it](images/setup.png)

The list on the left shows where you are. The ticket on the right fills in as you answer.

You see everything that will happen before anything is created. Choose **Create my workspace** and the dashboard opens.

![The last setup screen, listing what will be created](images/setup-plan.png)

## Teach it your voice

Do this before the first draft. It makes the biggest difference.

1. Open **Settings**, the icon at the top right.
2. Under **Posts you wrote yourself**, paste one post and choose **Add it**. Repeat until you have at least three. Five on different subjects is better.

   ![Settings, where you paste posts you wrote yourself](images/voice.png)

3. Leave them exactly as you wrote them. The rough edges are what make a draft sound like you.
4. In **Library**, choose **Add a true story** and write down three or four real moments: what happened, what was said, what it cost.

   ![The Add a true story box, filled in](images/add-story.png)

## Get your first draft

1. On **Today**, choose **Start it today** to begin the 56-day plan.
2. Choose **Get today's report**. It researches your subjects and writes a draft for each platform. This takes several minutes, and you can close the page while it works.
3. Open **To do**. Approve, edit or reject each draft, or answer its question.
4. Choose **Copy text** and post it yourself.

   ![An approved draft with Copy text, Save files and I posted it](images/ready.png)

5. Choose **I posted it** and paste the link.
6. Add its numbers about a day later.

## Open it another day

```sh
cd my-content
npx create-content-factory open
```

Use your own folder's name if you changed it. Keep that terminal window open while you use the dashboard.

## Use it on your phone

1. Put the phone on the same Wi-Fi as the computer.
2. Open the network address from the terminal in the phone's browser, including `http://`.
3. Type the six-digit code from the terminal. It changes each time you start the dashboard.

![The phone asking for the code](images/phone-code.png) ![Today on a phone](images/phone-today.png)

**Windows with WSL:** first choose **Let other devices in** in the terminal and say yes when Windows asks. You may need to do it again after a restart.

The connection isn't encrypted, so use it only on a network you trust.

### When you're away from home

[Tailscale](https://tailscale.com/download) connects your own devices privately, wherever they are, and encrypts the connection.

1. Install Tailscale on the computer and the phone, and sign in to the same account on both.
2. On the computer, run `tailscale serve --bg --http=80 http://localhost:4747`. On Windows, run it in PowerShell, even if the dashboard runs in WSL.
3. Open the address it shows on your phone, then type the code from the terminal once.

The computer has to be on, with the dashboard running. Don't use `tailscale funnel`, which puts the page on the public internet. To stop sharing, run `tailscale serve --http=80 off`.

## Let your AI set it up

Give an AI that can work with files a copy of [this project](https://github.com/smlee/create-content-factory), then ask:

```text
Set up Content Factory for me. Follow skill/setup.md.
```

Already have a content system? It can move your voice, stories, results and rules over. It reads the old system without changing it and shows you a plan first.

```text
Move my content system to Content Factory. Follow skill/setup.md. My current system is in PATH.
```
