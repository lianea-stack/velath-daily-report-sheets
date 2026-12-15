# Velath Daily Report Automation — Google Apps Script

Automated daily job reporting system built entirely inside Google Sheets + Google Apps Script. No software to install. No servers. No Docker. Runs entirely on Google Suite.

**Last updated:** December 2026  
**General Guide:** https://canva.link/huha9558dxprhch
---

## What it does

- Reads the **Daily Task Update** and **Next Working Day Plan** lines from the `Tasks` tab
- Reads the task table and shows each status as a coloured badge
- Sends a formatted HTML email between 5PM and 6PM, Monday–Saturday
- Allows preview and manual send from buttons in the Sheet or the Web App URL

---

## Stack

| Component | Details |
|---|---|
| Platform | Google Apps Script (bound to a Google Sheet) |
| Data source | Google Sheets — `Tasks` tab |
| Email method | `MailApp.sendEmail()` — no SMTP, no passwords |
| Schedule | Apps Script time-based trigger, 5PM–6PM Mon–Sat |
| Hosting | Google Cloud — no local infrastructure |

---

## Sheet Structure

Sheet tab name: **Tasks**

| Row | Contents |
|---|---|
| 1 | B1: `Daily Task Update:` · C1: free text |
| 2 | B2: `Next Working Day Plan:` · C2: free text |
| 3 | `TASKS` title (ignored by the script) |
| 4 | Header row |
| 5+ | Task data |

| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| No. | Task Description | Status | Date Given | Target Date | Remarks | Buttons (never read) |

Status values with their own colour: `Complete`, `In Progress`, `Next Step`, `On Hold`, `Deferred`. Anything else shows in grey.

---

## Quick Start

### Option A — Velath template

**[📋 Open Sheet Template](https://docs.google.com/spreadsheets/d/12gf7ifWg65nXTRLtuAg3KhvhJ-Jsed4cNPt6QGimfn8/copy)**

Then follow the [setup guide](docs/setup-guide.html) (download it and open it in a browser).

### Option B — From scratch

1. Create a Google Sheet with a `Tasks` tab laid out as above
2. Go to **Extensions → Apps Script** and paste in [`Code.gs`](Code.gs)
3. Edit the `CONFIG` block
4. Follow Steps 4–7 in the [setup guide](docs/setup-guide.html)

---

## Configuration

Day-to-day settings are in the `CONFIG` block at the top of `Code.gs`.

| Setting | Purpose |
|---|---|
| `senderName` | Sender display name and sign-off name |
| `companyName`, `reportTitle` | Email header |
| `toEmail`, `ccEmail`, `bccEmail` | Recipients (comma-separate several; `""` disables CC/BCC) |
| `sheetName`, `dataStartRow` | Tab name and first task row |
| `dailyUpdateCell`, `nextPlanCell` | Cells holding the two summary lines |
| `greeting`, `signoff` | Opening and closing lines |
| `replyTo` | Optional reply-to address |
| `skipDays` | Days not sent on schedule (Sunday = 0) |
| `subjectPrefix` | Subject text after the date |

Colours and email width are in `THEME`; status badge colours are in `STATUS_COLORS`.

---

## Web App URLs

After deploying, your Web App URL will look like:

```
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

| Action | URL |
|---|---|
| Preview report in browser | `YOUR_WEB_APP_URL?mode=preview` |
| Send report immediately | `YOUR_WEB_APP_URL?mode=send` |

---

## Deployment

### First-time deploy

1. In the Apps Script editor, click **Deploy → New deployment**
2. Click the gear icon → select **Web app**
3. Set **Execute as: Me** and **Who has access: Anyone**
4. Click **Deploy** and copy the Web App URL (keep it private: anyone with it can view or send the report)
5. Paste the URL into the `openPreview()` function in the script (replace `YOUR_DEPLOYMENT_ID`)
6. Redeploy as a new version

### After editing the script

Always redeploy so changes take effect:

**Deploy → Manage deployments → Edit → New version → Deploy**

The URL stays the same — you never need to update your bookmarks.

---

## Scheduled Trigger

Set up a time-based trigger to call `sendScheduled` automatically:

1. In the Apps Script editor, click the **clock icon** (Triggers) in the left sidebar
2. Click **+ Add Trigger**
3. Configure as:

| Setting | Value |
|---|---|
| Function | `sendScheduled` |
| Event source | Time-driven |
| Type | Day timer |
| Time of day | 5pm to 6pm |
| Timezone | Asia/Dubai (or your timezone) |

4. Click **Save**

The trigger fires sometime between 5PM and 6PM. Sundays are automatically skipped by the script.

---

## Testing

| Test | How |
|---|---|
| Preview | Click **Preview Report** button in the Sheet, or open `?mode=preview` URL |
| Manual send | Click **Send Report Now** button in the Sheet, or open `?mode=send` URL |
| Scheduled send | Select `sendScheduled` in the editor and click **Run** |
| View logs | Apps Script editor → **Executions** (play icon in left sidebar) |

> `doGet()` cannot be run from the editor — it requires a live browser request. Use the Web App URL instead.

---

## Repository Structure

```
velath-daily-report-sheets/
├── Code.gs                 ← The Apps Script
├── docs/
│   └── setup-guide.html    ← Step-by-step setup guide
├── README.md
├── CHANGELOG.md
└── .gitignore
```

---

## License

Internal use — Velath R&D. Not for redistribution.
