# AGENTS.md

Règles pour les agents IA et les contributeurs du projet (enchères en direct, WTR ESGI).

## Interdits

### Temps réel

- **Ne jamais utiliser de polling ni de long polling** (`setInterval` + `fetch`, requêtes répétées, etc.). C'est interdit par le sujet.
- Ne pas faire passer par SSE : salons, offres, modération (WebSocket obligatoire).
- Ne pas faire passer par WebSocket : fil d'actualités, notifications, tableau de bord (SSE obligatoire).
- Ne pas envoyer d'image par upload HTTP : elle passe par la connexion WebSocket.
- Ne pas faire confiance au client pour le compte à rebours, le prix courant ou la validité d'une offre : le serveur décide.

### Technique

- Ne pas ajouter de commentaires dans le code (`//`, `/* ... */`, JSDoc ou `<!-- ... -->`). Les explications vont dans la documentation Markdown.
- Ne pas écrire de JavaScript : back et front sont en TypeScript (pas de `.js` dans `src/` ni de `any` sans justification).
- Ne pas casser `docker compose up --build -d` : le projet, base comprise, doit se lancer avec cette seule commande.
- Ne pas dépendre d'un service installé sur la machine (base, outil) hors Docker.
- Ne pas modifier la structure `src/metier`, `src/routes`, `src/db`, `tests` sans accord de l'équipe.
- Ne pas mettre de logique métier dans les routes ou les handlers de sockets : elle va dans `src/metier/`.
- Ne pas ajouter de dépendance lourde ou inutile sans en parler.

### Sécurité

- Ne jamais committer de secrets, de `.env` ni de `data/db.json`. Seul `.env.example` est versionné.
- Ne pas laisser une route ou un événement admin sans contrôle de rôle.
- Ne pas laisser un utilisateur exclu d'un salon écrire ou enchérir.
- Ne pas faire confiance à l'identité envoyée par le client (auteur, rôle) : la tirer de l'authentification.
- Ne pas afficher de contenu utilisateur sans l'échapper (XSS dans le chat et les actualités).
- Ne pas exposer de mot de passe en clair en base : les hacher.

### Livrables (note de 0 sinon)

- Ne pas livrer un projet qui ne se lance pas.
- Ne pas livrer de comptes de test inutilisables : fixtures chargeables, un compte `user` et un compte `admin` documentés dans le README.
- Ne pas oublier dans `README.md` : prénom, NOM et classe de chaque membre, installation, variables du `.env`, chargement des fixtures, URL du site déployé.
- Ne pas oublier `.env.example` avec des valeurs qui fonctionnent en local.

## Pratiques

- Ne pas pousser directement sur `main` du code non testé : lancer `npm test` et `npx tsc --noEmit` avant.
- Ne pas supprimer ou désactiver un test pour le faire passer.
- Ne pas committer `node_modules`, `dist`, `data`.
- Ne pas réécrire le travail d'un autre membre sans le prévenir (voir `tache.md` pour la répartition).
- Ne pas laisser de `console.log` de debug ni de code mort.
- Ne pas modifier `tache.md` ou ce fichier pour contourner une règle.

## Rappel de la répartition des technologies

| Fonctionnalité                                          | Technique |
| ------------------------------------------------------- | --------- |
| Salon, chat, présence                                   | WebSocket |
| Offre (interaction)                                     | WebSocket |
| Modération                                              | WebSocket |
| Messages privés, images, « en train d'écrire », reprise | WebSocket |
| Fil d'actualités                                        | SSE       |
| Notifications                                           | SSE       |
| Tableau de bord admin                                   | SSE       |
