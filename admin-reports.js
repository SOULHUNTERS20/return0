// The "Reported problems" part of the admin page.
// admin.js starts it, after the database has said that this person is the admin.

function showReportsStatus(text, className = "") {
  byId("reports-status").textContent = text;
  byId("reports-status").className = className;
}

async function startReports() {
  // This runs a function in database-reports.sql. It gives the newest 100.
  const { data, error } = await db.rpc("admin_get_reports");
  if (error) {
    showReportsStatus("The reports could not be loaded. Refresh the page to try again.", "fail");
    return;
  }
  byId("reports").textContent = "";
  for (const report of data) byId("reports").append(makeReport(report));
  countReports();
}

function countReports() {
  const count = byId("reports").children.length;
  showReportsStatus(count === 0 ? "No problems reported." : count + " to look at. Newest first.");
}

function makeReport(report) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  const message = document.createElement("p");
  const about = document.createElement("p");
  const button = document.createElement("button");

  link.textContent = report.question_id;
  link.href = "question.html?id=" + encodeURIComponent(report.question_id);
  message.textContent = report.message; // textContent, so a student can't put HTML in our page
  message.className = "report-text";
  const date = new Date(report.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  about.textContent = (fullName(report) || "No name yet") + ", " + date;
  about.className = "report-about";
  button.textContent = "Done, delete it";
  button.onclick = () => deleteReport(report.id, item, button);

  item.append(link, message, about, button);
  return item;
}

async function deleteReport(id, item, button) {
  if (!confirm("Delete this report? You can't get it back.")) return;
  button.disabled = true;
  const { error } = await db.rpc("admin_delete_report", { report_id: id });
  if (error) {
    button.disabled = false;
    showReportsStatus("The report could not be deleted. Please try again.", "fail");
    return;
  }
  item.remove();
  countReports();
}
