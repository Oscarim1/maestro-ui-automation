/**
 * Maestro runScript — verifica el email de MACH vía Maildrop.
 *
 * Requiere la variable de entorno `inbox` (nombre del inbox sin @maildrop.cc)
 * inyectada por run.js como: -e inbox=inbox<timestamp>
 *
 * Pasos:
 *   1. Espera a recibir el email de verificación en el inbox de Maildrop (polling)
 *   2. Extrae el link de verificación del HTML
 *   3. Hace GET al link para completar la verificación
 *   4. Expone output.emailVerified = 'true'
 */

var MAILDROP_API = 'https://api.maildrop.cc/graphql';
var MAX_ATTEMPTS = 30;
var WAIT_MS = 5000;

// En Maestro runScript las variables de entorno están disponibles como vars JS globales
var inboxName = (typeof inbox !== 'undefined') ? inbox : null;
if (!inboxName) {
  throw new Error('Variable "inbox" no definida. Asegúrate de pasar -e inbox=<nombre> a Maestro.');
}

function graphqlRequest(query) {
  var response = http.post(MAILDROP_API, {
    body: JSON.stringify({ query: query }),
    headers: { 'Content-Type': 'application/json' },
  });
  return JSON.parse(response.body);
}

function sleep(ms) {
  var end = Date.now() + ms;
  while (Date.now() < end) { /* busy wait */ }
}

function extractVerificationLink(html) {
  // Busca href con indicadores típicos de links de verificación, fallback al primer link
  var patterns = [
    /href="(https?:\/\/[^"]*verif[^"]*)"/i,
    /href="(https?:\/\/[^"]*confirm[^"]*)"/i,
    /href="(https?:\/\/[^"]*token[^"]*)"/i,
    /href="(https?:\/\/[^"]*activate[^"]*)"/i,
    /href="(https?:\/\/[^"]+)"/,
  ];
  for (var i = 0; i < patterns.length; i++) {
    var match = html.match(patterns[i]);
    if (match) return match[1];
  }
  throw new Error('No se encontró link de verificación en el cuerpo del email.');
}

// Paso 1: Polling hasta recibir el email
var messageId = null;
for (var attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  var listResult = graphqlRequest(
    '{ inbox(mailbox: "' + inboxName + '") { id subject } }'
  );
  var messages = listResult.data && listResult.data.inbox;
  if (messages && messages.length > 0) {
    messageId = messages[0].id;
    break;
  }
  if (attempt < MAX_ATTEMPTS) sleep(WAIT_MS);
}

if (!messageId) {
  // Última consulta de diagnóstico: muestra la respuesta raw para entender el problema
  var diagRaw = http.post(MAILDROP_API, {
    body: JSON.stringify({ query: '{ inbox(mailbox: "' + inboxName + '") { id mailfrom subject } }' }),
    headers: { 'Content-Type': 'application/json' },
  });
  throw new Error(
    'No se recibió email en ' + inboxName + '@maildrop.cc ' +
    'después de ' + MAX_ATTEMPTS + ' intentos (' + (MAX_ATTEMPTS * WAIT_MS / 1000) + 's). ' +
    'Respuesta API: ' + diagRaw.body
  );
}

// Paso 2: Obtener el HTML del email
var msgResult = graphqlRequest(
  '{ message(mailbox: "' + inboxName + '", id: "' + messageId + '") { html } }'
);
var html = msgResult.data && msgResult.data.message && msgResult.data.message.html;
if (!html) {
  throw new Error('No se pudo obtener el contenido HTML del email (id: ' + messageId + ').');
}

// Paso 3: Extraer el link y seguirlo
var verificationLink = extractVerificationLink(html);

var verifyResponse = http.get(verificationLink, {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  },
});

output.emailVerified = 'true';
