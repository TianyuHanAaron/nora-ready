import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STORE_PATH = join(__dirname, '..', 'data', 'store.json');

let writeQueue = Promise.resolve();

async function ensureStore() {
  try {
    await readFile(STORE_PATH, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }

    await writeFile(STORE_PATH, JSON.stringify({ requests: [] }, null, 2));
  }
}

async function readStore() {
  await ensureStore();
  const raw = await readFile(STORE_PATH, 'utf8');
  const parsed = JSON.parse(raw);

  return {
    requests: Array.isArray(parsed.requests) ? parsed.requests : []
  };
}

async function writeStore(nextStore) {
  await writeFile(STORE_PATH, `${JSON.stringify(nextStore, null, 2)}\n`);
}

function queueWrite(task) {
  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

export async function listRequests() {
  const store = await readStore();
  return store.requests;
}

export async function getRequestById(requestId) {
  const requests = await listRequests();
  return requests.find((request) => request.id === requestId) ?? null;
}

export async function createRequest(request) {
  return queueWrite(async () => {
    const store = await readStore();
    store.requests.push(request);
    await writeStore(store);
    return request;
  });
}

export async function mutateRequest(requestId, updater) {
  return queueWrite(async () => {
    const store = await readStore();
    const index = store.requests.findIndex((request) => request.id === requestId);

    if (index === -1) {
      return null;
    }

    const current = store.requests[index];
    const updated = updater(current);
    store.requests[index] = updated;
    await writeStore(store);
    return updated;
  });
}
