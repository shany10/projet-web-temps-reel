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

## Modèles partagés

Les types sont définis dans `src/db/models.ts` et réexportés depuis `src/db/db.ts`.
La base contient les collections `users`, `lots`, `bids`, `messages` et `news`.

- `User` : email, nom affiché, hash du mot de passe (`passwordHash`), rôle `user` ou `admin`.
- `Lot` : titre, description, prix de départ et courant, durée en secondes, créateur, statut `pending`, `active` ou `closed`, dates de début et de fin, meilleur enchérisseur et gagnant.
- `Bid` : lot, utilisateur, montant et date de l'offre.
- `Message` : lot servant de salon, identifiant de l'auteur authentifié, texte et date.
- `NewsItem` : titre, contenu, auteur et éventuel lot associé.

Les identifiants sont numériques, les montants sont des entiers en centimes et les dates des chaînes ISO 8601 UTC.
Les dates de début/fin et les enchérisseurs d'un lot valent `null` tant qu'ils ne sont pas connus.
Les références portent les noms `lotId`, `userId`, `authorUserId`, `createdByUserId`, `highestBidderUserId` et `winnerUserId`.
Le serveur devra valider les références, les montants, les transitions de statut et les droits : ces types ne constituent pas une validation à l'exécution.

Le chat global actuel utilise temporairement `LegacyMessage` (auteur en texte libre).
Les anciens messages sont conservés sans leur inventer un utilisateur ou un lot ; les nouvelles collections manquantes sont initialisées au chargement.
Le passage du chat au modèle `Message` reste à faire avec l'authentification et les salons.
Le hash des mots de passe doit rester côté serveur et être exclu des réponses publiques.
