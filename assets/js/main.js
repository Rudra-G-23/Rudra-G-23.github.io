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
const mobileChat = window.matchMedia("(max-width: 600px)");
let launcherTimer;
function scheduleLauncherCollapse() {
  clearTimeout(launcherTimer);
  toggle.classList.remove("is-compact");
  if (mobileChat.matches) {
    launcherTimer = setTimeout(() => toggle.classList.add("is-compact"), 5000);
  }
}
mobileChat.addEventListener("change", scheduleLauncherCollapse);
scheduleLauncherCollapse();
const input = document.getElementById("chat-input");
const messages = document.getElementById("chat-messages");
const form = document.getElementById("chat-form");
function setChatOpen(open) {
  panel.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) {
    document.querySelector(".sample-questions").open = true;
    document.getElementById("questions-close").focus();
  } else toggle.focus();
}
toggle.addEventListener("click", () => setChatOpen(panel.hidden));
document
  .getElementById("chat-close")
  .addEventListener("click", () => setChatOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !panel.hidden) {
    if (document.querySelector(".sample-questions").open) closeQuestions();
    else setChatOpen(false);
  }
});
function closeQuestions() {
  document.querySelector(".sample-questions").open = false;
  document.querySelector(".sample-questions summary").focus();
}
document
  .getElementById("questions-close")
  .addEventListener("click", closeQuestions);
document.querySelectorAll("[data-question]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.question;
    document.querySelector(".sample-questions").open = false;
    resizeInput();
    input.focus();
  });
});
function resizeInput() {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 104)}px`;
}
input.addEventListener("input", resizeInput);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});
function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = `message ${sender}`;
  message.textContent = text;
  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}
function appendInline(container, text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  for (const token of tokens) {
    const tag =
      token.startsWith("**") && token.endsWith("**")
        ? "strong"
        : token.startsWith("`") && token.endsWith("`")
          ? "code"
          : null;
    if (!tag) {
      container.append(document.createTextNode(token));
      continue;
    }
    const element = document.createElement(tag);
    element.textContent = token.slice(
      tag === "strong" ? 2 : 1,
      tag === "strong" ? -2 : -1,
    );
    container.append(element);
  }
}

function renderReply(container, text) {
  container.replaceChildren();
  let list = null;
  let paragraph = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      list = null;
      paragraph = null;
      continue;
    }
    const item = line.match(/^(?:([-*•])|\d+[.)])\s+(.+)$/);
    if (item) {
      const tag = item[1] ? "ul" : "ol";
      if (!list || list.tagName.toLowerCase() !== tag) {
        list = document.createElement(tag);
        container.append(list);
      }
      const li = document.createElement("li");
      appendInline(li, item[2]);
      list.append(li);
      paragraph = null;
    } else {
      list = null;
      const heading = line.match(/^#{1,6}\s+(.+)$/);
      if (heading) {
        const title = document.createElement("p");
        const strong = document.createElement("strong");
        appendInline(strong, heading[1]);
        title.append(strong);
        container.append(title);
        paragraph = null;
      } else {
        if (!paragraph) {
          paragraph = document.createElement("p");
          container.append(paragraph);
        } else paragraph.append(document.createTextNode(" "));
        appendInline(paragraph, line);
      }
    }
  }
}

const CHATBOT_API_URL =
  "https://rudra-g-23-rudra-portfolio-rag-chatbot-api.hf.space/chat";
let pending = false;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question || pending) return;
  pending = true;
  document.querySelector(".sample-questions").open = false;
  const submit = form.querySelector("button");
  submit.disabled = true;
  input.value = "";
  resizeInput();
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
    renderReply(reply, answer);
  } catch (error) {
    reply.textContent =
      error.name === "AbortError"
        ? "The assistant is taking longer than expected. Please try again, or contact me by email."
        : "The assistant is unavailable right now. Please try again, or use the email link in Contact.";
  } finally {
    clearTimeout(timeout);
    pending = false;
    submit.disabled = false;
    messages.scrollTop = reply.offsetTop - 16;
  }
});
