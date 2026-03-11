# Changelog
Tutte le modifiche notevoli a questo progetto sono documentate qui.
Formato: `https://keepachangelog.com/en/1.0.0/`

## [Unreleased]

## [0.4.0] - 2026-03-11
### Added
- Staging environment con deploy separato (develop → staging, main → production)
- Health check gates post-deploy con 5 retry
- Docker healthchecks per backend, MongoDB, Redis
- Bundle analysis con rollup-plugin-visualizer
- frontend/PERFORMANCE.md baseline documentata

## [0.3.0] - 2026-03-11
### Added
- Dependabot configurato (npm weekly + github-actions monthly)
- CodeQL SAST workflow (push/PR/weekly schedule)
- SECURITY.md con vulnerability disclosure policy
- Issue Templates (bug report, feature request)
- CONTRIBUTING.md con git flow e conventional commits

## [0.2.0] - 2026-03-10
### Added
- ESLint + Prettier configurati (backend + frontend)
- Husky pre-commit e pre-push hooks
- Coverage threshold 45/35/45/45 con test mirati
- Health check endpoints /health e /health/deep
- Health check gate nel deploy workflow
- Redis cache middleware con TTL configurabile
- Structured logger (backend/utils/logger.js)
- PropTypes su tutti i componenti React

### Fixed
- 263 errori ESLint risolti
- 448 warning ESLint risolti

## [0.1.0] - 2026-02-27
### Added
- Setup iniziale progetto VYBE social network
- Backend Node.js/Express con MongoDB e Redis
- Frontend React + Vite + Tailwind CSS
- Socket.io per real-time
- BullMQ per job queue
- 2FA con speakeasy
- Docker + docker-compose
- CI/CD con GitHub Actions
- Swagger API documentation
- Privacy Policy e Termini e Condizioni
