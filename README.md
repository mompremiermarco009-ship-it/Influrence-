# Influrence

## Installation
```
npm install
```

## Site public (celui qui tourne sur Render)
```
npm start
```
→ http://localhost:3000 — hub + histoires. Aucune route admin ici : ce serveur est celui qui est déployé, il lit `data/stories.json` en lecture seule.

## Admin (à lancer UNIQUEMENT en local, jamais sur Render)
```
ADMIN_KEY=ta-cle-secrete npm run admin
```
(sous Windows PowerShell : `$env:ADMIN_KEY="ta-cle-secrete"; npm run admin`)

→ http://localhost:4000/admin — création d'histoires, chapitres illimités, import ou réutilisation d'images, bouton **Publier** en bas de page.

Le bouton Publier fait automatiquement `git add -A && git commit && git push`. Une fois pushé, Render redéploie tout seul le site public avec le nouveau contenu.

## Déploiement sur Render
- Build command : `npm install`
- Start command : `npm start`
- Variable d'environnement : rien d'obligatoire côté Render (`ADMIN_KEY` n'est utile qu'en local, puisque `/admin` n'existe pas sur le serveur public).

## Structure
```
server.js          → site public (déployé sur Render)
admin-server.js     → admin local uniquement (jamais déployé)
lib/shared.js       → code commun (données, gabarit HTML, menu)
menu/                → menu hamburger (trois barres, en haut à gauche)
admin-assets/        → CSS/JS propres à l'admin local
data/stories.json    → contenu du site (histoires + chapitres)
assets/images/uploads/ → images importées depuis l'admin
assets/music/uploads/  → musiques importées depuis l'admin
```
