# Répartition des tâches

Projet : enchères en direct (thème proposé du sujet), TypeScript, Express, Socket.IO (WebSocket), SSE, base JSON, Docker.

Contraintes éliminatoires (note 0 sinon) : le projet se lance avec `docker compose up --build -d`, les comptes de test fonctionnent. Polling et long polling interdits.

## Répartition

| Membre  | Groupe de tâches                                       | Points visés      |
| ------- | ------------------------------------------------------ | ----------------- |
| Shany   | Socle, authentification, salon en direct, livrables    | 2 + suivi + bonus |
| Sylvain | Enchères (lots, offres) et notifications               | 4 + bonus         |
| Abdoul  | Espace admin (actualités, tableau de bord, modération) | 4 + bonus         |

Chaque membre doit pouvoir expliquer son code en soutenance, ainsi que les choix WebSocket et SSE de ses fonctionnalités.

---

## Shany : socle, authentification, salon en direct

### Socle technique (à faire en premier, les autres en dépendent)

- [x] Migrer le front en TypeScript (le sujet impose TypeScript back et front)
- [x] Modèles de données : users (rôle `user` ou `admin`), lots, offres, messages, actualités
- [x] Authentification (login, session ou JWT) et middleware de rôles `user` / `admin`
- [x] Authentification des connexions Socket.IO et SSE (middleware SSE prêt pour les futurs flux)
- [x] Mise en place du serveur SSE de base, réutilisable (gestion des clients connectés)
- [ ] Fixtures : au moins 1 admin (commissaire-priseur), plusieurs users, quelques lots, actualités et messages
- [ ] Commande ou script de chargement des fixtures
- [ ] Fichier `.env` et `.env.example` (chaque variable expliquée)

### Salon en direct (WebSocket, 2 points)

- [ ] Rejoindre et quitter le salon d'un lot (rooms Socket.IO)
- [ ] Chat en temps réel dans le salon
- [ ] Liste des utilisateurs présents, mise à jour en direct
- [ ] Page front du salon

Le chat global authentifié et sa page existent. Le rattachement aux salons par lot, les rooms et la présence restent à réaliser.

### Livrables et déploiement

- [ ] Docker : `Dockerfile` et `docker-compose.yml` (application et base) fonctionnels
- [ ] README : prénom, NOM et classe de chaque membre, installation, `.env`, fixtures, 2 comptes de test (un par rôle)
- [ ] Suivi de projet (2 points) : projet lançable avec `docker compose up --build -d`
- [ ] Bonus : site déployé (1 point). Vérifier que SSE et WebSocket passent chez l'hébergeur, et mettre l'URL dans le README
- [ ] Bonus : « en train d'écrire » (WebSocket, 0,5 point)

Les fichiers Docker sont présents ; le lancement complet reste à valider. Le README décrit l'installation et l'authentification, mais doit encore inclure l'identité des membres, les fixtures, les comptes de test et l'URL déployée.

---

## Sylvain : enchères et notifications

### Lots et logique d'enchères (métier, `src/metier/`)

- [ ] Modèle d'un lot : prix de départ, durée, prix courant, meilleur enchérisseur, statut
- [ ] Compte à rebours tenu par le serveur
- [ ] Prolongation de 30 secondes pour une offre dans les 30 dernières secondes
- [ ] Clôture automatique du lot et désignation du gagnant
- [ ] Tests unitaires de la logique d'enchères (offre valide, trop basse, lot clos, prolongation)

### Interaction en direct : l'offre (WebSocket, 2 points)

- [ ] Événement `bid` : le serveur valide l'offre
- [ ] Confirmation ou refus motivé renvoyé à l'enchérisseur (offre trop basse, lot clos, utilisateur exclu)
- [ ] Diffusion du nouveau prix et du temps restant à tout le salon
- [ ] Interface front d'offre et affichage du compte à rebours

### Notifications (SSE, 2 points)

- [ ] Flux SSE de notifications par utilisateur, actif sur toutes les pages
- [ ] « Vous avez été surenchéri »
- [ ] « Vous avez remporté le lot »
- [ ] Autres événements du salon concernant l'utilisateur
- [ ] Affichage front (toast ou cloche) quelle que soit la page

### Bonus

- [ ] Reprise après coupure (WebSocket, 0,5 point) : rejoindre automatiquement ses salons et récupérer les messages manqués

---

## Abdoul : espace admin

### Publication d'actualités (SSE, 1 point) et fil d'actualités (SSE, 1 point)

- [ ] Formulaire admin de publication d'une actualité (prochaines ventes, nouveaux lots)
- [ ] Route protégée `admin` et enregistrement en base
- [ ] Flux SSE du fil d'actualités, reçu en direct par tous les users
- [ ] Page front du fil d'actualités côté user

### Gestion des lots (admin)

- [ ] Création de lots par le commissaire-priseur : titre, prix de départ, durée
- [ ] Liste et démarrage des lots (en lien avec la logique de Sylvain)
- [ ] Annonce automatique d'un nouveau lot dans le fil d'actualités

### Tableau de bord (SSE, 1 point)

- [ ] Flux SSE admin : nombre d'utilisateurs connectés
- [ ] Ventes en cours : prix courant et nombre d'enchérisseurs par salle
- [ ] Page front du tableau de bord, mise à jour en direct

### Modération (WebSocket, 1 point)

- [ ] Exclure un enchérisseur d'une salle depuis l'interface admin
- [ ] Retrait immédiat de la salle et blocage de l'écriture et des offres
- [ ] Notification de l'utilisateur exclu

### Bonus

- [ ] Messages privés (WebSocket, 0,5 point) : seul le destinataire reçoit, même avec plusieurs onglets
- [ ] Envoi d'images (WebSocket, 0,5 point) : image envoyée par la connexion WebSocket, sans upload HTTP

---

## Tâches communes

- [ ] Revue croisée du code avant le suivi et la soutenance
- [ ] Test à 2 navigateurs en même temps avec les comptes de test
- [ ] Préparer pour chaque fonctionnalité : ce qui circule sur la connexion et pourquoi WebSocket ou SSE
- [ ] Préparer la démonstration en direct (toutes les fonctionnalités et les bonus visés)

## Ordre conseillé

1. Shany : socle, auth, fixtures, Docker (débloque les autres)
2. En parallèle : salon (Shany), lots et offres (Sylvain), actualités et lots admin (Abdoul)
3. Notifications (Sylvain), tableau de bord et modération (Abdoul)
4. Bonus, déploiement, README final
