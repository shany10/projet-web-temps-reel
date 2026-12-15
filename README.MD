# Projet Web Temps Réel

Application de chat en temps réel : Node.js, TypeScript, Express, Socket.IO et base JSON (lowdb).

## Structure

```
public/          Client (index.html, client.js)
src/
  metier/        Logique métier (messageService.ts)
  routes/        Routes Express (messageRoutes.ts)
  db/            Accès à la base JSON (db.ts)
  app.ts         Application Express
  server.ts      Serveur HTTP + Socket.IO
tests/           Tests (Vitest + Supertest)
data/            Base JSON (db.json, ignorée par git)
Dockerfile, docker-compose.yml
```

## Prérequis

- Node.js 22+ ou Docker

## Lancement en local

```bash
npm install
npm run dev      # développement, http://localhost:3000
npm run build    # compilation vers dist/
npm start        # production
npm test         # tests
```

## Lancement avec Docker

```bash
docker compose up --build -d
docker compose logs -f
docker compose down
```

L'application est disponible sur http://localhost:3000. Le dossier `./data` est monté dans le conteneur pour conserver la base.

## API

| Méthode | Route           | Description                            |
| ------- | --------------- | -------------------------------------- |
| GET     | `/api/messages` | Liste des messages                     |
| POST    | `/api/messages` | Crée un message `{ "author", "text" }` |

## Socket.IO

- Client → serveur : `message` avec `{ author, text }`
- Serveur → clients : `message` avec le message enregistré
- Serveur → client : `error` en cas de message invalide

## Configuration

- `PORT` : port d'écoute (défaut `3000`)
