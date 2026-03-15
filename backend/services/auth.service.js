/**
 * auth.service.js — Backward-compatibility shim (Sprint 26)
 *
 * Questo file NON contiene più logica: re-esporta tutto da services/auth/index.js.
 * Tutti gli import esistenti di questo file continuano a funzionare senza modifiche.
 *
 * Per i nuovi import preferire: import { ... } from './auth/index.js'
 */
export * from './auth/index.js';
export { default } from './auth/index.js';
