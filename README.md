# 🚀 Terraform VM Forge

**Terraform VM Forge** est une application moderne conçue pour simplifier le provisionnement d'infrastructures sur Google Cloud Platform (GCP). Elle offre une interface élégante et sécurisée pour générer et exécuter du code Terraform en un clic.

---

## ✨ Fonctionnalités

- **Authentification Flexible** : Connectez-vous via l'application-default credentials (CLI gcloud) ou via une clé de compte de service JSON.
- **Sélection Gérée** : Récupération dynamique et en temps réel de vos projets GCP, des zones disponibles et du catalogue complet des types de machines.
- **Déploiement "One-Click"** : Automatisez la chaîne complète `init -> plan -> apply` avec un seul bouton.
- **Sécurité renforcée** : Confirmations explicites avant chaque action critique.
- **Thèmes Personnalisables** : Basculez entre un mode **Sombre** (Nuit) et un mode **Clair** (Jour) avec un fond blanc pur et des contrastes optimisés.
- **Multi-plateforme** : Disponible en version Web et en application Desktop (Electron).
- ** Terminal Intégré** : Suivez l'exécution de Terraform en temps réel directement dans l'interface.

---

## 🛠️ Installation

### Prérequis
- [Node.js](https://nodejs.org/) (v18+)
- [Google Cloud CLI](https://cloud.google.com/sdk/docs/install)
- [Terraform](https://www.terraform.io/downloads)

### Étapes
1. Clonez le dépôt.
2. Installez les dépendances :
   ```bash
   npm install
   ```

---

## 🚀 Utilisation

### Mode Développement
Pour lancer l'application en mode développement avec rechargement automatique :
```bash
npm run dev
```

### Mode Production (Recommandé)
Nous avons mis en place une commande simplifiée pour lancer l'application en mode production.

**Option 1 : Utilisation de l'alias (recommandé)**
Si l'alias est configuré (voir section Configuration ci-dessous), tapez simplement :
```bash
terra
```
Pour changer le port :
```bash
terra 3001
```
Pour lancer la version Desktop :
```bash
terra --electron
```

**Option 2 : Utilisation directe du script**
```bash
./run_app.sh [--port XXXX] [--electron]
```

---

## ⚙️ Configuration de l'Alias (Mac)

Pour lancer l'application de n'importe où, ajoutez cette ligne à votre fichier `~/.zshrc` :
```bash
alias terra='/Users/zento/Documents/perso/application/terraformApp/run_app.sh'
```
Puis rechargez votre configuration : `source ~/.zshrc`.

---

## 🏗️ Architecture du Projet

- **Frontend** : Next.js 16 (App Router) + React 19.
- **UI** : Vanilla CSS avec Design System dynamique (Glassmorphism).
- **Backend API** : Routeurs Next.js pour l'interaction avec GCP et Terraform.
- **Desktop** : Electron pour l'encapsulation native.

---

## 🛡️ Sécurité Terraform
L'application génère un fichier `main.tf` optimisé avec :
- Adresse IP statique réservée.
- Injection de clés SSH sécurisée.
- Support du OS Login.
- Whitelisting IP pour le port 22 et 80/443.
