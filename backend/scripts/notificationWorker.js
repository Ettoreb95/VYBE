// Avvia il worker delle notifiche
import '../queues/notificationWorker.js';
// Mantiene il processo attivo
setInterval(() => {}, 1 << 30);
