# Disaster Recovery Plan

## RTO (Recovery Time Objective): 2 ore
## RPO (Recovery Point Objective): 24 ore (backup giornaliero alle 02:00)

## Scenario A — VPS distrutto completamente

### Prerequisiti
- Accesso a GitHub (codice + secrets)
- Nuovo VPS con Ubuntu 22.04 LTS
- Ultimo backup MongoDB da /var/backups/vybe/

### Steps (stima: 90 minuti)
1. Provision nuovo VPS (10 min)
    - Ubuntu 22.04, min 2GB RAM, 20GB SSD
    - Apri porte: 80, 443, 22

2. Setup base (15 min)
    apt update && apt install -y docker.io docker-compose-v2 git
    systemctl enable docker

3. Clona repo e configura (10 min)
    git clone `https://github.com/Ettoreb95/VYBE.git`  /opt/vybe
    cp /opt/vybe/.env.example /opt/vybe/backend/.env
    # Compila .env con i valori da GitHub Secrets

4. Avvia stack (5 min)
    cd /opt/vybe && docker compose up -d

5. Restore backup MongoDB (20 min)
    # Copia backup da storage sicuro
    bash scripts/backup/mongodb-restore.sh vybe-backup-YYYYMMDD_HHMMSS.tar.gz

6. Aggiorna DNS (30 min)
    # Punta A record al nuovo IP VPS

