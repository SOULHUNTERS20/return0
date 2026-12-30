// The "Report a problem" form on the question page. question.js starts it.

function startReport() {
  if (!db) return; // login is not set up, so there is nowhere to send a report
  byId("report-area").hidden = false;
  byId("report-form").hidden = !user;
  byId("report-login").hidden = Boolean(user);
  byId("report-login-button").onclick = logIn; // in account.js
  byId("report-form").onsubmit = sendReport;
}

function showReportStatus(text, className = "") {
  byId("report-status").textContent = text;
  byId("report-status").className = className;
}

async function sendReport(event) {
  event.preventDefault(); // stop the browser from reloading the page
  const problem = byId("report-text").value.trim();
  if (problem.length < 5) {
    showReportStatus("Write a few words about the problem.", "fail");
    return;
  }

  byId("send-report").disabled = true;
  showReportStatus("Sending...");
  // This runs a function in database-reports.sql.
  const { error } = await db
    .rpc("send_report", { for_question: id, problem: problem })
    .abortSignal(AbortSignal.timeout(10000));
  byId("send-report").disabled = false;

  if (!error) {
    byId("report-text").value = "";
    showReportStatus("Sent. Thank you!", "pass");
  } else if (error.code === "P0001") {
    showReportStatus("You can send 5 reports a day. Please try again tomorrow.", "fail");
  } else {
    showReportStatus("It could not be sent. Please try again.", "fail");
  }
}
