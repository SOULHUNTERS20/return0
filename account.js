// Login, and saving solved questions to the student's account.
// Supabase does the hard work: it talks to Google and stores the data.

let user = null;         // the person who is logged in, or null
let savedAnswers = {};   // their solved questions, like { "id-card": "#include..." }
let failedAnswers = {};  // answers that failed the admin's recheck, in the same form
let profile = null;      // their names, like { username: "asha_1", display_name: "Asha" }
let showAdminButton = false; // true only for the admin
let accountProblem = ""; // a message for the student if something went wrong

// "db" is our connection to Supabase. It is null if login is not set up yet.
let db = null;
if (SUPABASE_URL && SUPABASE_KEY && window.supabase) {
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce" } });
}

// Finds out who is logged in and loads their solved questions.
// Every page waits for this before it shows any saved work.
async function loadAccount() {
  if (!db) return;

  if (new URLSearchParams(location.search).has("error")) {
    accountProblem = "Login did not finish. Please try again.";
  }

  const { data } = await db.auth.getSession();
  if (data.session) {
    user = data.session.user;
    await Promise.all([loadSavedAnswers(), loadProfile(), checkAdmin()]);
  }
  showAccount();

  // If the person logs out or changes account, even in another tab, start the page again.
  db.auth.onAuthStateChange(function (event, session) {
    const newId = session ? session.user.id : null;
    const oldId = user ? user.id : null;
    if (newId !== oldId) location.reload();
  });
}

const PROFILE_COLUMNS = "username, display_name, last_display_name, name_locked_until";

async function loadProfile() {
  // Here too, the database rules only give us our own row.
  const { data } = await db
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .abortSignal(AbortSignal.timeout(10000))
    .single();
  profile = data; // null if it could not be loaded
}

// Asks the database whether this person is the admin.
// This only decides who sees the button. The database protects the admin page itself.
async function checkAdmin() {
  const { data } = await db.rpc("is_admin").abortSignal(AbortSignal.timeout(10000));
  showAdminButton = data === true;
}

// Gives back "Asha (asha_1)", or only one of the two names if the other is missing.
function fullName(person) {
  if (person.display_name && person.username) return person.display_name + " (" + person.username + ")";
  return person.display_name || person.username;
}

async function loadSavedAnswers() {
  // We don't ask for one person's rows here. The database rules only ever give us our own.
  const { data, error } = await db
    .from("submissions")
    .select("question_id, code, check_result")
    .abortSignal(AbortSignal.timeout(10000)); // give up after 10 seconds

  if (error) {
    accountProblem = "Your saved progress could not be loaded. Refresh the page to try again.";
    return;
  }
  for (const row of data) {
    if (row.check_result === "failed") {
      failedAnswers[row.question_id] = row.code;
      continue; // it doesn't count as solved
    }
    savedAnswers[row.question_id] = row.code;
    removeGuestCopy(row.question_id, row.code); // in storage.js
  }
}

// Gives back true if the answer is safely in the database.
async function saveAnswer(id, code) {
  // If an earlier answer failed the recheck, remove it to make room for this one.
  // The database only lets us remove our own failed answers.
  const removal = await db
    .from("submissions")
    .delete()
    .match({ user_id: user.id, question_id: id, check_result: "failed" })
    .abortSignal(AbortSignal.timeout(10000));
  if (removal.error) return false;

  // If this question is already there, the database keeps the first answer.
  const { error } = await db
    .from("submissions")
    .upsert({ question_id: id, code: code }, { onConflict: "user_id,question_id", ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(10000));

  if (error) return false;
  delete failedAnswers[id];
  if (!savedAnswers[id]) savedAnswers[id] = code;
  return true;
}

// ---------- The login area at the top of the page ----------

function showAccount() {
  const area = document.getElementById("account");
  const button = document.createElement("button");
  area.textContent = "";

  if (user) {
    const link = document.createElement("a");
    link.href = "profile.html";
    if (!profile) link.textContent = "My profile";
    else link.textContent = profile.username ? fullName(profile) : "Choose a username";
    button.textContent = "Log out";
    button.onclick = logOut;
    area.append(link);

    if (showAdminButton) {
      const admin = document.createElement("a");
      admin.textContent = "Admin";
      admin.href = "admin.html";
      admin.className = "button";
      area.append(admin);
    }
    area.append(button);
  } else {
    button.textContent = "Log in with Google";
    button.onclick = logIn;
    area.append(button);
  }
}

async function logIn() {
  // After Google, come back to this same page.
  let page = location.origin + location.pathname;
  const id = new URLSearchParams(location.search).get("id");
  if (id) page += "?id=" + encodeURIComponent(id);

  await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: page,
      // Always ask which Google account, because college computers are shared.
      queryParams: { prompt: "select_account" },
    },
  });
}

async function logOut() {
  // "local" means only this browser. onAuthStateChange above then restarts the page.
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) alert("Could not log out. Check your internet and try again.");
}
