// Gets the questions from the database.
// If that doesn't work, the site keeps using the backup copy in questions.js.

// Gives back true if the questions came from the database.
async function loadQuestions() {
  if (!db) return false;

  // The database decides who sees what: students get published questions, the admin also gets drafts.
  const { data, error } = await db
    .from("questions")
    .select("id, title, topic, text, input, output, tests, published")
    .order("position")
    .abortSignal(AbortSignal.timeout(8000)); // give up after 8 seconds
  if (error || data.length === 0) return false;

  QUESTIONS.length = 0; // empty the backup list, then fill it with the new one
  // Keep each topic together. A question added later goes to the end of its topic.
  const topics = [...new Set(data.map((question) => question.topic))];
  for (const topic of topics) {
    QUESTIONS.push(...data.filter((question) => question.topic === topic));
  }
  return true;
}
