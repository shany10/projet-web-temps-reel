const socket = io();
const list = document.getElementById("messages");

function add(m) {
  const li = document.createElement("li");
  li.textContent = `${m.author}: ${m.text}`;
  list.appendChild(li);
}

fetch("/api/messages")
  .then((r) => r.json())
  .then((ms) => ms.forEach(add));
socket.on("message", add);

document.getElementById("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const author = document.getElementById("author").value;
  const text = document.getElementById("text");
  socket.emit("message", { author, text: text.value });
  text.value = "";
});
