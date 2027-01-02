# Projet Web Temps Réel

Application de chat en temps réel : Node.js, TypeScript, Express, Socket.IO et base JSON (lowdb).

## Structure

```
public/          Client (index.html, client.ts)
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

L'historique exige une session. L'envoi de messages passe exclusivement par WebSocket ; la route POST du prototype a été retirée.

## Socket.IO

- Client → serveur : `message` avec `{ text }`
- Serveur → clients : `message` avec le message enregistré
- Serveur → client : `error` en cas de message invalide

Socket.IO utilise exclusivement le transport WebSocket (`transports: ["websocket"]` côté client et serveur).
Le cookie de session HTTP authentifie la connexion ; les identifiants, auteurs et rôles envoyés par le client sont ignorés.
Le serveur tire le nom et l'identifiant de l'auteur de l'utilisateur connecté, contrôle chaque message et ferme tous les WebSockets de la session lors de sa révocation ou de son expiration.
Un message contient au maximum 2000 caractères. Les origines étrangères sont refusées à l'ouverture du WebSocket.

## Configuration

- `PORT` : port d'écoute (défaut `3000`)
- `COOKIE_SECURE` : `true` derrière HTTPS pour n'envoyer le cookie de session qu'en HTTPS ; absent ou `false` pour le développement local HTTP.
- `APP_ORIGIN` : origine publique exacte (exemple : `https://encheres.example.com`) à définir derrière un proxy ; en local, l'origine WebSocket doit correspondre à l'en-tête `Host`.

## Authentification HTTP

- `POST /api/auth/register` : JSON `{ "email", "displayName", "password" }`. Mot de passe de 12 à 128 caractères. Le rôle créé est toujours `user`.
- `POST /api/auth/login` : JSON `{ "email", "password" }`. Retourne l'utilisateur public et pose un cookie `wtr_session` HttpOnly, SameSite Strict, valable huit heures.
- `GET /api/auth/me` : utilisateur connecté, ou réponse 401.
- `POST /api/auth/logout` : révoque la session et efface le cookie.

Les mots de passe sont hachés avec scrypt et un sel aléatoire. Le hash n'est jamais inclus dans les réponses d'authentification.
Les sessions sont conservées en mémoire côté serveur : un redémarrage déconnecte tous les utilisateurs. Ce stockage convient à une seule instance.
Les inscriptions et connexions sont limitées chacune à dix tentatives par adresse IP sur quinze minutes. Derrière un proxy, l'adresse visible reste celle du proxy tant qu'une configuration de confiance explicite n'est pas ajoutée.
Le middleware `requireRoles(auth, "admin")` protège les futures routes admin ; `requireRoles(auth)` exige uniquement une connexion. Il lit le rôle actuel en base.
Les comptes admin seront fournis par les fixtures ; aucune route publique ne permet de choisir ce rôle.

Exemple local (cookies conservés dans un fichier temporaire) :

```bash
curl -H 'Content-Type: application/json' -d '{"email":"user@example.com","displayName":"User","password":"un-mot-de-passe-solide"}' http://localhost:3000/api/auth/register
curl -c /tmp/wtr-cookies -H 'Content-Type: application/json' -d '{"email":"user@example.com","password":"un-mot-de-passe-solide"}' http://localhost:3000/api/auth/login
curl -b /tmp/wtr-cookies http://localhost:3000/api/auth/me
curl -b /tmp/wtr-cookies -X POST http://localhost:3000/api/auth/logout
```

La page d'accueil permet de s'inscrire, de se connecter et de se déconnecter. Le chat et l'historique exigent une session valide.
Le client TypeScript est compilé dans `dist/public/client.js` par `npm run build:client`, également lancé par `npm run dev` et `npm run build`.
Après une modification du client en développement, relancer `npm run build:client`, puis recharger la page.

## Serveur SSE réutilisable

`GET /api/events` ouvre un flux authentifié avec le cookie de session. Le serveur envoie immédiatement l'événement `ready`. Une session absente ou invalide reçoit une réponse 401 ; la révocation ou l'expiration termine le flux.

`SseServer` dans `src/sse.ts` gère les connexions, y compris plusieurs onglets par utilisateur. `clientCount` donne leur nombre. Les connexions fermées, en erreur ou trop lentes sont retirées ; `close()` termine tous les flux.

Pour partager une instance avec les services métier, créer `const sse = new SseServer()` puis la passer à `createApp(service, auth, sse)`. `sse.publish({ event: "news", data: actualite })` diffuse à tous les clients ; `sse.publish({ event: "notification", data: notification }, userId)` cible les connexions d'un utilisateur. Les données sont sérialisées en JSON. Le champ `id` optionnel identifie un événement, sans stockage ni rejeu automatique.

Le navigateur peut utiliser `new EventSource("/api/events")` et `addEventListener("news", ...)`, puis lire `JSON.parse(event.data)`. Afficher les textes reçus avec `textContent`.

Ce flux partagé est destiné aux actualités publiques et aux notifications ciblées. Les données du tableau de bord admin devront passer par un flux distinct protégé par le rôle `admin`.

## Authentification des flux SSE

Placer `requireSseRoles(auth)` avant le handler d'un flux utilisateur, ou `requireSseRoles(auth, "admin")` pour un flux admin.
Le middleware réutilise le cookie de session, refuse l'accès avant l'ouverture du flux (401/403) et expose l'utilisateur public dans `res.locals.user`.
Il termine le flux à la révocation ou à l'expiration de la session et libère son abonnement quand le client ferme la connexion.
Cette gestion utilise une échéance unique côté serveur et des événements internes, sans polling.
Le serveur SSE gère les en-têtes `text/event-stream` et le nettoyage sur `close`. La publication métier des actualités, des notifications et du tableau de bord reste à intégrer.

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

Le chat global actuel utilise temporairement `LegacyMessage` (nom d'auteur conservé pour l'affichage, identifiant authentifié sur les nouveaux messages).
Les anciens messages sont conservés sans leur inventer un utilisateur ou un lot ; les nouvelles collections manquantes sont initialisées au chargement.
Le passage du chat au modèle `Message` lié à un lot reste à faire avec les salons.
Le hash des mots de passe doit rester côté serveur et être exclu des réponses publiques.
