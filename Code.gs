// =============================================================================
// Velath Daily Report Automation — Google Apps Script
// =============================================================================
// Author:      Liane Acero
// Role:        R&D Engineer, Velath
// Last updated: July 2026
// Repository:  https://github.com/lianea-stack/velath-daily-report-sheets
//
// WHAT THIS SCRIPT DOES:
//   - Reads the "Daily Task Update" and "Next Working Day Plan" summary lines
//   - Reads task entries from a Google Sheet ("Tasks" tab)
//   - Builds a formatted HTML email (summary block + task table with colored
//     status badges)
//   - Sends the email automatically at 5PM Monday–Saturday
//   - Allows manual preview and manual send via Sheet buttons
//   - Also supports preview and send via Web App URL parameters
//
// HOW TO USE:
//   1. Fill in the CONFIG block below with your details
//   2. Deploy as a Web App (Deploy → New deployment → Web app)
//   3. Set a time-based trigger on sendScheduled() for 5PM–6PM
//   4. Assign sendNow() and openPreview() to buttons in the Sheet
//
// SHEET STRUCTURE EXPECTED (tab: "Tasks"):
//   Row 1 → B1: "Daily Task Update:"        C1: free text
//   Row 2 → B2: "Next Working Day Plan:"    C2: free text
//   Row 3 → "PROJECTS" title (ignored by the script)
//   Row 4 → Header row: A: No. | B: Task Description | C: Status |
//                       D: Date Given | E: Target Date | F: Remarks | G: (buttons)
//   Row 5+ → Task data (columns A–F only; column G holds the Sheet buttons
//            and is never read as data)
// =============================================================================


// =============================================================================
// ── SECTION 1: CONFIGURATION
// =============================================================================
// This is the ONLY section you need to edit for day-to-day changes.
// =============================================================================

const CONFIG = {

  // Sender display name shown in the recipient's inbox.
  senderName: "Liane",

  // Company name + report title shown in the email masthead.
  companyName: "📊 Velath Engineering International FZC",
  reportTitle: "Daily Job Report",

  // Primary recipient(s) — comma-separate for multiple.
  toEmail: "recipient@company.com",

  // CC recipients — leave "" to disable.
  ccEmail: "",

  // BCC recipients — leave "" to disable.
  bccEmail: "",

  // Exact name of the sheet tab. Case-sensitive.
  // NOTE: renamed from "Sheet1" to "Tasks".
  sheetName: "Tasks",

  // Row where task data begins (row 5, since rows 1–4 are now summary /
  // title / header rows). Change this if you add/remove rows above the table.
  dataStartRow: 5,

  // Cell references for the two summary lines at the top of the sheet.
  dailyUpdateCell: "C1",   // content next to "Daily Task Update:"
  nextPlanCell:    "C2",   // content next to "Next Working Day Plan:"

  // Greeting line at the top of every email.
  greeting: "Dear GM,",

  // Sign-off line above the sender name.
  signoff: "Regards,",

  // Reply-To override — leave "" to use the default sender address.
  replyTo: "",

  // Days of week to skip on the scheduled trigger. Sunday = 0.
  skipDays: [0],

  // Text added before the date in the subject line.
  subjectPrefix: "R&D - Daily Report",

};

// -----------------------------------------------------------------------------
// THEME
// -----------------------------------------------------------------------------
// Colors used for the masthead and table header. Change `primary` to restyle
// the whole email in one place.
// -----------------------------------------------------------------------------
const THEME = {
  primary:      "#ee3131",  // masthead + table header background
  primaryDark:  "#5c1717",  // sign-off name / accent text
  emailMaxWidth: "1400px",  // cap so ultra-wide monitors don't stretch too far
};

// -----------------------------------------------------------------------------
// STATUS BADGE COLORS
// -----------------------------------------------------------------------------
// Maps each Status value (must match your Sheet's dropdown text exactly,
// case-sensitive) to a badge color. Add/edit entries here if you add new
// status options to the dropdown. Anything not listed falls back to
// STATUS_COLORS.__default.
// -----------------------------------------------------------------------------
const STATUS_COLORS = {
  "Complete":    { bg: "#dcfce7", text: "#166534", border: "#22c55e" },
  "In Progress": { bg: "#dbeafe", text: "#1e40af", border: "#3b82f6" },
  "Next Step":   { bg: "#fef9c3", text: "#854d0e", border: "#eab308" },
  "On Hold":     { bg: "#fee2e2", text: "#991b1b", border: "#ef4444" },
  "Deferred":    { bg: "#f1f5f9", text: "#475569", border: "#94a3b8" },
  __default:     { bg: "#f1f5f9", text: "#475569", border: "#94a3b8" },
};


// =============================================================================
// ── SECTION 2: WEB APP ENTRY POINT
// =============================================================================
// ?mode=preview  → renders the email HTML in the browser
// ?mode=send     → sends the email, then shows a confirmation
// (no mode)      → shows a simple status page
//
// IMPORTANT: Do NOT run doGet() directly from the Apps Script editor.
// =============================================================================

function doGet(e) {

  const mode = (e && e.parameter && e.parameter.mode) ? e.parameter.mode : "";

  if (mode === "preview") {
    const html = buildEmail();
    return HtmlService.createHtmlOutput(html)
      .setTitle("Daily Report Preview")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  } else if (mode === "send") {
    const html = buildEmail();
    sendReport(html);
    return HtmlService.createHtmlOutput(
      "<p style='font-family:sans-serif;padding:20px;color:#15803d;'>" +
      "✅ Report sent successfully to " + CONFIG.toEmail + ".</p>"
    );

  } else {
    return HtmlService.createHtmlOutput(
      "<p style='font-family:sans-serif;padding:20px;color:#64748b;'>" +
      "Daily Report Web App is running.<br>" +
      "Append <code>?mode=preview</code> or <code>?mode=send</code> to the URL.</p>"
    );
  }
}


// =============================================================================
// ── SECTION 3: SCHEDULED SEND (called by time-based trigger)
// =============================================================================

function sendScheduled() {

  const today = new Date().getDay();

  if (CONFIG.skipDays.includes(today)) {
    Logger.log("sendScheduled: Skipping today (day " + today + " is in skipDays list).");
    return;
  }

  const html = buildEmail();
  sendReport(html);

  Logger.log("sendScheduled: Report sent successfully.");
}


// =============================================================================
// ── SECTION 4: MANUAL SEND (assigned to "Send Report Now" button in Sheet)
// =============================================================================

function sendNow() {

  const ui = SpreadsheetApp.getUi();

  const response = ui.alert(
    "Send Daily Report",
    "Send the daily report email now to " + CONFIG.toEmail + "?",
    ui.ButtonSet.YES_NO
  );

  if (response !== ui.Button.YES) {
    Logger.log("sendNow: User cancelled.");
    return;
  }

  const html = buildEmail();
  sendReport(html);

  ui.alert("✅ Report sent to " + CONFIG.toEmail + ".");
  Logger.log("sendNow: Report sent successfully.");
}


// =============================================================================
// ── SECTION 5: OPEN PREVIEW (assigned to "Preview Report" button in Sheet)
// =============================================================================
// IMPORTANT: Replace the URL below with YOUR deployed Web App URL if you
// redeploy to a new URL. If you only click "New version" the URL stays the
// same and you do NOT need to touch this.
// =============================================================================

function openPreview() {

  const webAppUrl = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec";

  const previewUrl = webAppUrl + "?mode=preview&t=" + new Date().getTime();

  const html = HtmlService.createHtmlOutput(
    "<p style='font-family:sans-serif;font-size:14px;padding:10px;'>" +
    "Click the link below to preview the report in a new tab:<br><br>" +
    "<a href='" + previewUrl + "' target='_blank' " +
    "style='color:#3b9eff;font-weight:600;'>Open Report Preview ↗</a>" +
    "</p>"
  )
  .setWidth(360)
  .setHeight(120);

  SpreadsheetApp.getUi().showModalDialog(html, "Preview Report");
}


// =============================================================================
// ── SECTION 6: EMAIL BUILDER
// =============================================================================
// buildEmail() reads:
//   1. The two summary cells (Daily Task Update / Next Working Day Plan)
//   2. The task table starting at CONFIG.dataStartRow, columns A–F only
// ...and assembles the full HTML email.
// =============================================================================

function buildEmail() {

  // ── OPEN SHEET ──
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.sheetName);

  if (!sheet) {
    throw new Error(
      "Sheet tab '" + CONFIG.sheetName + "' not found. " +
      "Check CONFIG.sheetName and make sure the tab exists."
    );
  }

  // ── READ SUMMARY LINES ──
  const dailyUpdateText = sheet.getRange(CONFIG.dailyUpdateCell).getValue();
  const nextPlanText    = sheet.getRange(CONFIG.nextPlanCell).getValue();

  // ── READ TASK TABLE (columns A–F only, skipping the BUTTONS column G) ──
  const lastRow = sheet.getLastRow();
  let tableRows = "";
  let rowCount = 0;

  if (lastRow >= CONFIG.dataStartRow) {
    const numRows = lastRow - CONFIG.dataStartRow + 1;
    const data = sheet.getRange(CONFIG.dataStartRow, 1, numRows, 6).getValues();

    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      // A=0 No. | B=1 Task Description | C=2 Status | D=3 Date Given | E=4 Target Date | F=5 Remarks
      const stepNo     = row[0];
      const taskDesc   = row[1];
      const status     = row[2];
      const dateGiven  = row[3];
      const targetDate = row[4];
      const remarks    = row[5];

      // Skip blank rows
      if (!taskDesc || taskDesc.toString().trim() === "") continue;

      rowCount++;

      const formattedGiven  = formatDate(dateGiven);
      const formattedTarget = formatDate(targetDate);

      let duration = "—";
      if (formattedGiven !== "—" && formattedTarget !== "—") {
        duration = formattedGiven + " → " + formattedTarget;
      } else if (formattedGiven !== "—") {
        duration = formattedGiven + " → (no target)";
      } else if (formattedTarget !== "—") {
        duration = "(no start) → " + formattedTarget;
      }

      const rowBg = (rowCount % 2 === 0) ? "#f8fafc" : "#ffffff";
      const displayNo = (stepNo !== "" && stepNo !== null) ? stepNo : rowCount;

      tableRows += `
      <tr style="background:${rowBg};">
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;font-size:13px;color:#64748b;white-space:nowrap;">${escapeHtml(displayNo)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#1e293b;">${escapeHtml(taskDesc)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;white-space:nowrap;">${statusBadge(status)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#1e293b;white-space:nowrap;">${escapeHtml(duration)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">${escapeHtml(remarks)}</td>
      </tr>`;
    }
  }

  if (rowCount === 0) {
    tableRows = `
      <tr>
        <td colspan="5" style="padding:20px;text-align:center;font-size:13px;color:#94a3b8;font-style:italic;">
          No tasks found in ${CONFIG.sheetName} today.
        </td>
      </tr>`;
  }

  // ── SUBJECT DATE ──
  const now = new Date();
  const dd  = String(now.getDate()).padStart(2, "0");
  const mm  = String(now.getMonth() + 1).padStart(2, "0");
  const yy  = String(now.getFullYear()).slice(-2);

  // ── SUMMARY BLOCK HTML (only rendered if the cells have content) ──
  let summaryBlock = "";
  if ((dailyUpdateText && dailyUpdateText.toString().trim() !== "") ||
      (nextPlanText && nextPlanText.toString().trim() !== "")) {

    summaryBlock = `
          <tr>
            <td style="padding:0 28px 16px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                     style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                ${(dailyUpdateText && dailyUpdateText.toString().trim() !== "") ? `
                <tr style="background:#f8fafc;">
                  <td style="padding:10px 14px;width:170px;vertical-align:top;font-size:12px;font-weight:700;color:${THEME.primaryDark};border-bottom:1px solid #e2e8f0;white-space:nowrap;">Daily Task Update</td>
                  <td style="padding:10px 14px;font-size:13px;color:#1e293b;border-bottom:1px solid #e2e8f0;">${escapeHtml(dailyUpdateText)}</td>
                </tr>` : ""}
                ${(nextPlanText && nextPlanText.toString().trim() !== "") ? `
                <tr>
                  <td style="padding:10px 14px;width:170px;vertical-align:top;font-size:12px;font-weight:700;color:${THEME.primaryDark};white-space:nowrap;">Next Working Day Plan</td>
                  <td style="padding:10px 14px;font-size:13px;color:#1e293b;">${escapeHtml(nextPlanText)}</td>
                </tr>` : ""}
              </table>
            </td>
          </tr>`;
  }

  // ── ASSEMBLE FULL HTML EMAIL ──
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${CONFIG.subjectPrefix}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 16px;">
    <tr>
      <td align="center">

        <table width="100%" cellpadding="0" cellspacing="0"
               style="max-width:${THEME.emailMaxWidth};background:#ffffff;border-radius:10px;
                      box-shadow:0 2px 12px rgba(0,0,0,0.07);overflow:hidden;">

          <!-- Header bar -->
          <tr>
            <td style="background:${THEME.primary};padding:26px 32px;">
              <div style="color:#ffffff;font-size:19px;font-weight:700;letter-spacing:0.2px;">
                ${escapeHtml(CONFIG.companyName)} — ${escapeHtml(CONFIG.reportTitle)}
              </div>
              <div style="color:#f1d9d9;font-size:13px;margin-top:4px;">
                ${now.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}
              </div>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:22px 28px 8px;">
              <p style="margin:0;font-size:14px;color:#1e293b;">${escapeHtml(CONFIG.greeting)}</p>
              <p style="margin:10px 0 0;font-size:13.5px;color:#475569;">
                Please find below the R&amp;D task status update for today.
              </p>
            </td>
          </tr>

          <!-- Summary block (Daily Task Update / Next Working Day Plan) -->
          ${summaryBlock}

          <!-- Task table -->
          <tr>
            <td style="padding:8px 28px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                     style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">

                <thead>
                  <tr style="background:${THEME.primary};">
                    <th style="padding:10px 12px;text-align:center;font-size:12px;color:#ffffff;font-weight:600;white-space:nowrap;">#</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#ffffff;font-weight:600;">Task Description</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#ffffff;font-weight:600;white-space:nowrap;">Status</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#ffffff;font-weight:600;white-space:nowrap;">Duration</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#ffffff;font-weight:600;">Remarks</th>
                  </tr>
                </thead>

                <tbody>${tableRows}</tbody>

              </table>
            </td>
          </tr>

          <!-- Sign-off -->
          <tr>
            <td style="padding:0 28px 28px;">
              <p style="margin:0;font-size:13.5px;color:#1e293b;">${escapeHtml(CONFIG.signoff)}</p>
              <p style="margin:4px 0 0;font-size:13.5px;font-weight:600;color:${THEME.primaryDark};">${escapeHtml(CONFIG.senderName)}</p>
            </td>
          </tr>

          <!-- Footer bar -->
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 28px;">
              <p style="margin:0;font-size:11px;color:#94a3b8;">
                This is an automated report generated by Google Apps Script. Do not reply to this email directly.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;

  return html;
}


// =============================================================================
// ── SECTION 7: EMAIL SENDER
// =============================================================================

function sendReport(html) {

  const now = new Date();
  const dd  = String(now.getDate()).padStart(2, "0");
  const mm  = String(now.getMonth() + 1).padStart(2, "0");
  const yy  = String(now.getFullYear()).slice(-2);
  const subject = "[" + dd + "-" + mm + "-" + yy + "] " + CONFIG.subjectPrefix;

  const mailOptions = {
    htmlBody: html,
    name:     CONFIG.senderName,
  };

  if (CONFIG.ccEmail && CONFIG.ccEmail.trim() !== "") {
    mailOptions.cc = CONFIG.ccEmail;
  }

  if (CONFIG.bccEmail && CONFIG.bccEmail.trim() !== "") {
    mailOptions.bcc = CONFIG.bccEmail;
  }

  if (CONFIG.replyTo && CONFIG.replyTo.trim() !== "") {
    mailOptions.replyTo = CONFIG.replyTo;
  }

  MailApp.sendEmail(CONFIG.toEmail, subject, "", mailOptions);

  Logger.log("sendReport: Email sent. To: " + CONFIG.toEmail + " | Subject: " + subject);
}


// =============================================================================
// ── SECTION 8: HELPER FUNCTIONS
// =============================================================================

/**
 * formatDate(value)
 * Converts a Sheet cell value into "DD Mon YYYY". Returns "—" if invalid/empty.
 */
function formatDate(value) {
  if (!value || value === "") return "—";

  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day:   "2-digit",
    month: "short",
    year:  "numeric",
  });
}

/**
 * escapeHtml(text)
 * Escapes special HTML characters so cell content displays safely in the email.
 */
function escapeHtml(text) {
  const str = String(text || "");

  return str
    .replace(/&/g,  "&amp;")
    .replace(/</g,  "&lt;")
    .replace(/>/g,  "&gt;")
    .replace(/"/g,  "&quot;")
    .replace(/'/g,  "&#39;");
}

/**
 * statusBadge(status)
 * Wraps a Status value in a colored inline-CSS badge based on STATUS_COLORS.
 * Falls back to STATUS_COLORS.__default if the status text isn't in the map
 * (e.g. a typo or a new dropdown option you haven't added colors for yet).
 */
function statusBadge(status) {
  const label = String(status || "").trim();
  if (label === "") return "—";

  const colors = STATUS_COLORS[label] || STATUS_COLORS.__default;

  return `<span style="display:inline-block;padding:3px 10px;border-radius:12px;` +
    `font-size:11.5px;font-weight:600;white-space:nowrap;` +
    `background:${colors.bg};color:${colors.text};border:1px solid ${colors.border};">` +
    `${escapeHtml(label)}</span>`;
}