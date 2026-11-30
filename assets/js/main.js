const themeToggle = document.getElementById("theme-toggle");
function updateThemeLabel() {
  const dark = document.documentElement.dataset.theme === "dark";
  themeToggle.title = `Switch to ${dark ? "light" : "dark"} theme`;
  themeToggle.setAttribute(
    "aria-label",
    `Switch to ${dark ? "light" : "dark"} theme`,
  );
}
updateThemeLabel();
themeToggle.addEventListener("click", () => {
  const theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {}
  updateThemeLabel();
});
document.getElementById("year").textContent = new Date().getFullYear();
const panel = document.getElementById("chatbot-panel");
const toggle = document.getElementById("chatbot-toggle");
const input = document.getElementById("chat-input");
const messages = document.getElementById("chat-messages");
const form = document.getElementById("chat-form");
function setChatOpen(open) {
  panel.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) input.focus();
  else toggle.focus();
}
toggle.addEventListener("click", () => setChatOpen(panel.hidden));
document
  .getElementById("chat-close")
  .addEventListener("click", () => setChatOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !panel.hidden) setChatOpen(false);
});
document.querySelectorAll("[data-question]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.question;
    input.focus();
  });
});
function addMessage(text, sender) {
  const message = document.createElement("p");
  message.className = `message ${sender}`;
  message.textContent = text;
  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}
const CHATBOT_API_URL =
  "https://rudra-g-23-rudra-portfolio-rag-chatbot-api.hf.space/chat";
let pending = false;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question || pending) return;
  pending = true;
  const submit = form.querySelector("button");
  submit.disabled = true;
  input.value = "";
  addMessage(question, "user");
  const reply = addMessage("Waiting for a response…", "bot");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(CHATBOT_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Service unavailable");
    const data = await response.json();
    const answer =
      typeof data === "string"
        ? data
        : data.response || data.answer || data.message || data.text;
    if (typeof answer !== "string" || !answer.trim())
      throw new Error("Invalid response");
    reply.textContent = answer;
  } catch (error) {
    reply.textContent =
      error.name === "AbortError"
        ? "The assistant is taking longer than expected. Please try again, or contact me by email."
        : "The assistant is unavailable right now. Please try again, or use the email link in Contact.";
  } finally {
    clearTimeout(timeout);
    pending = false;
    submit.disabled = false;
    messages.scrollTop = messages.scrollHeight;
  }
});
