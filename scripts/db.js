require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });

const { MongoClient } = require('mongodb');

const CONNECTION_STRING = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || 'automation-results';

if (!CONNECTION_STRING) {
  throw new Error('Falta MONGO_URI en el archivo .env');
}

const AUTOMATION_CONNECTION_STRING = process.env.AUTOMATION_MONGO_URI;

if (!AUTOMATION_CONNECTION_STRING) {
  throw new Error('Falta AUTOMATION_MONGO_URI en el archivo .env');
}

let client;
let automationClient;

async function connect() {
  if (!client) {
    client = new MongoClient(CONNECTION_STRING);
    await client.connect();
  }
  return client.db(DB_NAME);
}

async function disconnect() {
  if (client) {
    await client.close();
    client = null;
  }
  if (automationClient) {
    await automationClient.close();
    automationClient = null;
  }
}

async function ensureAutomationClient() {
  if (!automationClient) {
    automationClient = new MongoClient(AUTOMATION_CONNECTION_STRING);
    await automationClient.connect();
  }
  return automationClient;
}


/**
 * Obtiene el machId de un usuario desde account-service.accounts filtrando por RUT.
 * @param {string} rut - Número de RUT sin puntos ni dígito verificador (campo documentNumber)
 * @returns {Promise<string>} - machId del usuario
 */
async function getMachIdByRut(rut) {
  const client = await ensureAutomationClient();
  const account = await client.db('account-service').collection('accounts').findOne(
    { documentNumber: String(rut) }
  );
  if (!account) {
    throw new Error(`No se encontró cuenta en 'account-service.accounts' para documentNumber: ${rut}`);
  }
  if (!account.machId) {
    throw new Error(`El documento de accounts no tiene campo 'machId' para RUT: ${rut}`);
  }
  return account.machId;
}

/**
 * Actualiza el email de un usuario en la colección 'emails' de la base de datos 'email-verification-service'.
 * @param {string} machId   - ID del usuario en MACH (campo machId del documento)
 * @param {string} newEmail - Nuevo email a asignar
 */
async function updateEmailByMachId(machId, newEmail) {
  const client = await ensureAutomationClient();
  const result = await client.db('email-verification-service').collection('emails').updateOne(
    { machId },
    {
      $set: { email: newEmail, uniqueEmail: newEmail },
      $unset: { confirmedAt: '' },
    }
  );
  if (result.matchedCount === 0) {
    throw new Error(`No se encontró documento en 'emails' con machId: ${machId}`);
  }
}

/**
 * Obtiene un documento de la colección indicada según un filtro.
 * @param {string} collection  - Nombre de la colección (ej: 'user')
 * @param {object} filter      - Filtro MongoDB (ej: { name: 'unapruebita' })
 * @returns {Promise<object>}  - Documento encontrado
 */
async function getUser(collection, filter = {}) {
  const db = await connect();
  const user = await db.collection(collection).findOne(filter);
  if (!user) {
    throw new Error(`No se encontró documento en '${collection}' con filtro: ${JSON.stringify(filter)}`);
  }
  return user;
}

/**
 * Actualiza un documento en la colección indicada.
 * @param {string} collection - Nombre de la colección
 * @param {object} filter     - Filtro para encontrar el documento
 * @param {object} update     - Campos a actualizar (ej: { pin: "1234" })
 */
async function updateUser(collection, filter, update) {
  const db = await connect();
  await db.collection(collection).updateOne(filter, { $set: update });
}

const RECOVERY_GOALS = ['sign-up', 'new-sign-up', 'recover-account', 'recover-account-biometric'];

// Solo Onfido: phone se maneja por UI (código 1234), email queda auto-verificado
// por el cambio de email previo en email-verification-service.
const ONFIDO_CHALLENGES = [
  'request-automated-selfie',
  'check-automated-selfie',
  'get-result-automated-selfie',
];

/**
 * Inserta todos los challenges de recuperación (phone, email, onfido) como completados
 * en el registro de autenticación activo, evitando que la app muestre cualquier pantalla
 * de challenge.
 *
 * Debe llamarse DESPUÉS de que el usuario toque "Iniciar recuperación", momento en que
 * el backend crea el documento en authentications con el array de challenges.
 *
 * @param {string} rut - RUT del usuario
 */
async function passAllChallenges(rut) {
  const client = await ensureAutomationClient();
  const collection = client.db('authentication-service').collection('authentications');

  const record = await collection.findOne(
    {
      rut: String(rut),
      goal: { $in: RECOVERY_GOALS },
      challenges: { $exists: true },
      completedAt: { $exists: false },
    },
    { sort: { createdAt: -1 } }
  );

  if (!record) {
    throw new Error(`No se encontró registro activo en 'authentications' para RUT: ${rut}`);
  }
  if (!record.challenges || record.challenges.length === 0) {
    throw new Error(`El registro no tiene challenges para RUT: ${rut}`);
  }

  const challengeId = record.challenges[record.challenges.length - 1]._id;
  const now = new Date();

  for (const name of ONFIDO_CHALLENGES) {
    record.challenges.push({ name, authenticationLevel: 0, attemptsRemaining: 2, _id: challengeId, completedAt: now });
    await collection.replaceOne({ _id: record._id }, record);
  }
}


module.exports = { connect, disconnect, getUser, updateUser, getMachIdByRut, updateEmailByMachId, passAllChallenges };
