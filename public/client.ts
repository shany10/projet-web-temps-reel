interface ChatMessage { id: number; author: string; text: string }
interface ChatUser { displayName: string }
interface ChatSocket {
  on(event: "connect" | "disconnect", handler: () => void): void;
  on(event: "connect_error", handler: (error: Error) => void): void;
  on(event: "error", handler: (message: string) => void): void;
  on(event: "message", handler: (message: ChatMessage) => void): void;
  emit(event: "message", payload: { text: string }): void;
  connect(): void;
  disconnect(): void;
}
declare function io(options: { transports: string[]; autoConnect: boolean }): ChatSocket;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Élément manquant : ${id}`);
  return found as T;
}

const socket = io({ transports: ["websocket"], autoConnect: false });
const statusMessage = element("status");
const messages = element("messages");
const send = element<HTMLButtonElement>("send");
const seen = new Set<number>();
let generation = 0;

async function api<T>(url: string, body?: object): Promise<T> {
  const response = await fetch(url, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : undefined);
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Requête refusée");
  return data as T;
}

function showLogin(message = "Connectez-vous pour accéder au chat.") {
  generation++;
  socket.disconnect();
  element("authentication").hidden = false;
  element("chat").hidden = true;
  messages.replaceChildren();
  seen.clear();
  send.disabled = true;
  statusMessage.textContent = message;
}

function add(message: ChatMessage) {
  if (seen.has(message.id)) return;
  seen.add(message.id);
  const li = document.createElement("li");
  li.dataset.id = String(message.id);
  li.textContent = `${message.author}: ${message.text}`;
  const next = Array.from(messages.children).find(child => Number((child as HTMLElement).dataset.id) > message.id);
  messages.insertBefore(li, next ?? null);
}

function showChat(user: ChatUser) {
  generation++;
  element("authentication").hidden = true;
  element("chat").hidden = false;
  element("identity").textContent = `Connecté : ${user.displayName}`;
  statusMessage.textContent = "Connexion au chat…";
  socket.connect();
}

socket.on("connect", () => {
  send.disabled = false;
  statusMessage.textContent = "Chat connecté";
  const current = generation;
  void api<ChatMessage[]>("/api/messages").then(history => {
    if (current === generation) history.forEach(add);
  }).catch((error: Error) => { if (current === generation) showLogin(error.message); });
});
socket.on("message", add);
socket.on("error", message => { statusMessage.textContent = message; });
socket.on("connect_error", error => { showLogin(error.message); });
socket.on("disconnect", () => {
  send.disabled = true;
  showLogin("Connexion interrompue. Reconnectez-vous pour reprendre le chat.");
});

element<HTMLFormElement>("login-form").addEventListener("submit", event => {
  event.preventDefault();
  void api<{ user: ChatUser }>("/api/auth/login", {
    email: element<HTMLInputElement>("login-email").value,
    password: element<HTMLInputElement>("login-password").value,
  }).then(({ user }) => {
    element<HTMLInputElement>("login-password").value = "";
    showChat(user);
  }).catch((error: Error) => { statusMessage.textContent = error.message; });
});

element<HTMLFormElement>("register-form").addEventListener("submit", event => {
  event.preventDefault();
  void api("/api/auth/register", {
    email: element<HTMLInputElement>("register-email").value,
    displayName: element<HTMLInputElement>("register-name").value,
    password: element<HTMLInputElement>("register-password").value,
  }).then(() => {
    element<HTMLInputElement>("login-email").value = element<HTMLInputElement>("register-email").value;
    element<HTMLFormElement>("register-form").reset();
    statusMessage.textContent = "Compte créé. Vous pouvez vous connecter.";
  }).catch((error: Error) => { statusMessage.textContent = error.message; });
});

element("logout").addEventListener("click", () => {
  void api("/api/auth/logout", {}).then(() => showLogin("Vous êtes déconnecté."))
    .catch((error: Error) => { statusMessage.textContent = error.message; });
});

element<HTMLFormElement>("form").addEventListener("submit", event => {
  event.preventDefault();
  if (send.disabled) return;
  const input = element<HTMLInputElement>("text");
  socket.emit("message", { text: input.value });
  input.value = "";
});

void api<{ user: ChatUser }>("/api/auth/me").then(({ user }) => showChat(user)).catch(() => showLogin());
