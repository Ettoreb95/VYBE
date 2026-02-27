# Rapporto Tecnico: Piattaforma Ettore Progetto
**Data:** 25 Febbraio 2026
**Versione:** 1.0.0
**Stato:** Fase di Sviluppo Frontend (Avanzato)

---

## Indice Analitico
1. [Sommario Esecutivo](#1-sommario-esecutivo)
2. [Architettura del Sistema](#2-architettura-del-sistema)
3. [Moduli e Componenti Implementati](#3-moduli-e-componenti-implementati)
4. [Interfacce e Dati](#4-interfacce-e-dati)
5. [Roadmap e Sviluppi Futuri](#5-roadmap-e-sviluppi-futuri)
6. [Problematiche Tecniche e Rischi](#6-problematiche-tecniche-e-rischi)
7. [Metriche e Qualità](#7-metriche-e-qualità)
8. [Appendice](#8-appendice)

---

## 1. Sommario Esecutivo
Il progetto "Ettore Progetto" consiste nello sviluppo di una piattaforma web interattiva focalizzata sulla gestione di community, thread di discussione e networking professionale. Allo stato attuale, l'applicazione è una Single Page Application (SPA) simulata, costruita con tecnologie web standard (HTML5, CSS3, JavaScript ES6+) senza dipendenze da framework pesanti. Il sistema implementa funzionalità avanzate lato client come un sistema di chat persistente, gestione dello stato utente locale, filtri dinamici per i contenuti e un'interfaccia utente responsiva e accessibile.

L'obiettivo principale della fase corrente è consolidare l'esperienza utente (UX) e l'interfaccia (UI) prima dell'integrazione con un backend reale.

---

## 2. Architettura del Sistema

### 2.1 Overview Architetturale
L'applicazione segue un'architettura **Client-Side Static**, dove la logica di business, il rendering dei dati e la persistenza dello stato sono gestiti interamente dal browser dell'utente.

*   **Frontend**: Multi-page application con navigazione tradizionale ma componenti SPA-like (Chat, Modal).
*   **Styling**: Ibrido. Utilizzo di **Tailwind CSS** (via CDN) per le utility classes e **CSS Custom Properties** (`css/sidebar.css`, `chat.css`) per componenti riutilizzabili e branding.
*   **Logic**: JavaScript Vanilla (ES6+) modulare.
*   **Data Layer**: `localStorage` del browser utilizzato come database NoSQL persistente per simulare un backend.

### 2.2 Stack Tecnologico
| Categoria | Tecnologia | Note |
| :--- | :--- | :--- |
| **Markup** | HTML5 | Semantico, ARIA-compliant |
| **Stile** | CSS3 + Tailwind CSS | Flexbox/Grid layout, Variabili CSS |
| **Scripting** | JavaScript (ES6+) | Moduli non bundlati, Async/Await |
| **Assets** | SVG, PNG | Icone vettoriali ottimizzate |
| **Server** | Python `http.server` | Ambiente di sviluppo locale |

---

## 3. Moduli e Componenti Implementati

### 3.1 Layout & Navigation (100% Completato)
*   **Sidebar**: Navigazione laterale responsiva con menu collassabile su mobile. Gestita da `js/sidebar.js`.
*   **Header**: Barra superiore standardizzata con Logo, Ricerca Globale e Profilo Utente.
*   **Footer**: Sticky footer (`.vybe-footer`) implementato con Flexbox, include copyright dinamico (2026) e link legali. Standardizzato su tutte le 7 pagine.

### 3.2 Sistema di Chat (95% Completato)
*   **Architettura**: Modulo autonomo (`chat.js`, `chat.css`).
*   **Funzionalità**:
    *   Lista amici/contatti nella sidebar (solo Home/Index).
    *   Finestre di chat fluttuanti (draggable) e ridimensionabili.
    *   Persistenza stato (finestre aperte, messaggi, posizione) via `localStorage`.
    *   Simulazione risposte automatiche.
*   **Copertura**: Integrato su tutte le pagine (`homepage.html`, `team.html`, `profile.html`, ecc.).

### 3.3 Feed e Contenuti (90% Completato)
*   **Rendering**: Generazione dinamica di card per i post (`renderPosts`, `renderRecommended`).
*   **Interazioni**:
    *   Like, Commenti (contatori aggiornati localmente).
    *   Salva/Nascondi Thread.
    *   **Filtri**: Per Topic (es. "microgrid", "team") e Specializzazione.
    *   **Ordinamento**: Per Rilevanza (algoritmo custom) o Recenti.
*   **Features UI**: Toggle "Inverti Colori" per accessibilità visiva (`filter: invert(1)`).

### 3.4 Profilo Utente (85% Completato)
*   **Pagina Profilo**: `profile.html` con gestione avatar e informazioni personali.
*   **Interessi**: Tag cloud interattiva per aggiungere/rimuovere interessi che influenzano l'algoritmo del feed.

---

## 4. Interfacce e Dati

### 4.1 API e Servizi Esterni
Attualmente il sistema non comunica con API REST esterne. Le dipendenze esterne sono limitate a:
*   **CDN Tailwind CSS**: `https://cdn.tailwindcss.com`
*   **Google Fonts**: Famiglia "Inter".

### 4.2 Schema Dati (LocalStorage)
Il "database" locale è strutturato come segue:

| Chiave (`Key`) | Tipo | Descrizione |
| :--- | :--- | :--- |
| `ep-user-profile` | JSON Object | Dati utente (nome, ruolo, interessi). |
| `ep-chat-state` | JSON Object | Stato finestre chat (aperte/chiuse, messaggi). |
| `ep-saved-threads` | Array[Int] | ID dei post salvati. |
| `ep-hidden-threads` | Array[Int] | ID dei post nascosti. |
| `ep-history-topics` | Array[String] | Cronologia topic visualizzati (per raccomandazioni). |
| `ep-tags-db` | Array[String] | Database tag disponibili nel sistema. |

---

## 5. Roadmap e Sviluppi Futuri

### Fase 3: Backend Integration (Q2 2026)
*   Sostituzione `localStorage` con API RESTful (Node.js/Python).
*   Database Relazionale (PostgreSQL) per utenti e post.
*   Autenticazione reale (JWT/OAuth).

### Fase 4: Real-time & Collaboration (Q3 2026)
*   WebSockets (Socket.io) per chat in tempo reale.
*   Notifiche push server-side.

### Fase 5: Mobile & PWA (Q4 2026)
*   Service Workers per supporto offline.
*   Manifest.json per installazione su mobile.

---

## 6. Problematiche Tecniche e Rischi

1.  **Scalabilità Dati**: L'uso di array in-memory e `localStorage` non è scalabile oltre poche centinaia di record. Necessaria migrazione a DB.
2.  **Duplicazione Logica**: La logica di rendering del feed è parzialmente duplicata tra `homepage.html` e `index.html`. Si consiglia refactoring in un modulo JS condiviso (`feed-manager.js`).
3.  **Manutenzione HTML**: Le modifiche strutturali (es. header) richiedono editing manuale su 7 file. Soluzione futura: Template engine o Framework a componenti (React/Vue).

---

## 7. Metriche e Qualità

*   **Accessibilità (a11y)**:
    *   Contrasto colori verificato (WCAG AA).
    *   Ruoli ARIA (`role="navigation"`, `aria-label`) implementati sui componenti principali.
    *   Navigazione da tastiera supportata.
*   **Performance**:
    *   Load Time: < 500ms (locale).
    *   First Contentful Paint (FCP): Immediato (Static HTML).
*   **Test Coverage**:
    *   Unit Test: 0% (Assenti).
    *   Manual Testing: 100% (Verifica funzionale su Chrome/Safari).

---

## 8. Appendice

### 8.1 Flusso Dati (Esempio: Interazione Like)
1.  **User Action**: Click su pulsante "Like".
2.  **Event Handler**: `homepage.html` -> `click` listener.
3.  **Logic**: Aggiornamento contatore DOM + Aggiornamento stato oggetto `post` in memoria.
4.  **Persistence**: (Attualmente volatile per i post, persistente per chat/profilo).

### 8.2 Schema Relazionale Simulato
```mermaid
erDiagram
    USER ||--o{ POST : writes
    USER ||--o{ COMMENT : writes
    USER ||--o{ CHAT_MESSAGE : sends
    POST ||--o{ COMMENT : has
    POST }|--|{ TOPIC : tagged_with
    USER }|--|{ TOPIC : interested_in
```
