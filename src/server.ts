import http from "node:http";
import { createApp } from "./app.js";
import { createDb } from "./db/db.js";
import { MessageService } from "./metier/messageService.js";
import { AuthService } from "./metier/authService.js";
import { createSocketServer } from "./routes/socketRoutes.js";

const db = await createDb("data/db.json");
const service = new MessageService(db);
const auth = new AuthService(db);

const httpServer = http.createServer();
createSocketServer(httpServer, service, auth);
httpServer.on("request", createApp(service, auth));

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, () => console.log(`http://localhost:${port}`));
