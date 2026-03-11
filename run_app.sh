#!/bin/bash

# Script pour lancer Terraform VM Forge en mode production

# Chemin absolu du projet
PROJECT_DIR="/Users/zento/Documents/perso/application/terraformApp"
PORT=3000
USE_ELECTRON=false

# Analyse des arguments
while [[ "$#" -gt 0 ]]; do
    case $1 in
        --electron) USE_ELECTRON=true ;;
        --port) PORT="$2"; shift ;;
        [0-9]*) PORT="$1" ;; # Permet de passer juste le numéro du port
    esac
    shift
done

echo "Lancement de l'application..."

# Aller dans le répertoire du projet
cd "$PROJECT_DIR" || exit

# Étape 1: Vérifier si le dossier .next existe, sinon builder
if [ ! -d ".next" ]; then
    echo "Build de production non trouvé. Génération en cours..."
    npm run build
fi

# Étape 2: Lancer l'application
if [ "$USE_ELECTRON" = true ]; then
    echo "Lancement en mode Desktop (Electron)..."
    # Note: Electron est souvent configuré sur le port 3000 dans les fichiers source,
    # mais ici on lance l'exécutable sur le code buildé si possible.
    ./node_modules/.bin/electron .
else
    echo "Lancement en mode Web (Next.js Start)..."
    echo "L'application sera disponible sur http://localhost:$PORT"
    npm run start -- -p "$PORT"
fi
