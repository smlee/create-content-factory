# Privacy and help

## What leaves your computer

- **To your AI's company:** what a job needs, such as your voice samples, stories, notes for the day and results. Anything you list as private in `voice.md` is sent too, so the AI knows what to avoid. Leave out what it must never see.
- **To websites:** whatever your AI searches for.
- **To Content Factory:** nothing. There is no account, telemetry or server of ours.

It never posts, replies, messages or follows. It has no access to your social accounts.

## Who can open the dashboard

- The computer it runs on, without a code.
- Any other device that types the code. It only needs the code once, and stays signed in for a year, even after a restart. If the computer's network address changes, the device needs the code again. Five wrong tries pause it for a minute. Choose **Sign out other devices** in the terminal to sign them all out.

A device with the code can read and change everything in the dashboard, and start work that uses your AI. The connection is plain `http`, so someone on the same network could read it. Don't use the network address on public Wi-Fi, and don't forward the port to the internet. To use it away from home, see [When you're away from home](getting-started.md#when-youre-away-from-home).

## Problems

**My phone can't open the page.**
Check that it's on the same Wi-Fi, not a guest network or mobile data, and that the address starts with `http://`. A firewall on the computer can also block it.

**On Windows, "Other devices can't reach it yet."**
Choose **Let other devices in** and say yes. If it stops working after a restart, do it again. To remove the permission later, run these in PowerShell as an administrator, with your own network address:

```text
netsh interface portproxy delete v4tov4 listenaddress=YOUR-ADDRESS listenport=4747
Remove-NetFirewallRule -DisplayName "Content Factory 4747"
```

**"No AI could finish."**
The message says what each one did. "Isn't installed" means the command wasn't found. "Reached a limit or needs you to sign in" means opening that AI once by itself will usually show why. Details are in `log.txt` in the newest folder under `runs/`.

**Every draft fails review.**
Open one and read why. The usual cause is thin material: add true stories with real details, and at least three posts you wrote yourself. If it keeps failing for something you don't mind, edit `skill/quality.md`.

**It asks a question instead of writing.**
It had no true material for today's type of post. Answer it, or draft a topic of your own from Library.

**Drafts don't sound like me.**
Replace weak samples in `voice.md` with posts on different subjects. Edit drafts before you post them, then look for a pattern in Settings.

**Results shows no comparison.**
It needs five earlier posts on that platform, measured at the same age.

**"Port 4747 is already in use."**
The dashboard is probably already open in another window. Without `--port`, it moves to the next free one by itself.

**A file can't be read.**
Something in it isn't valid, often a missing comma in `factory.json`. The message names the file. Nothing is overwritten.

## Uninstall

Stop the dashboard and delete your workspace folder. That folder holds your work, so copy anything you want first. On Windows, also remove the permission above.
