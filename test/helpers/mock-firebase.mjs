function deepClone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) return value.map(deepClone);
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = deepClone(val);
  }
  return out;
}

function makeDocSnapshot(id, data) {
  return {
    id,
    exists: data !== undefined,
    data: () => (data === undefined ? undefined : deepClone(data)),
  };
}

export function createMockFirestore({ failOn = {} } = {}) {
  const store = new Map();
  let autoId = 0;
  let transactionCount = 0;

  function maybeFail(operation, targetPath) {
    const hook = failOn[operation];
    if (typeof hook === 'function') {
      hook(targetPath);
    } else if (hook === true || (typeof hook === 'string' && targetPath.startsWith(hook))) {
      throw new Error(`Simulated Firestore failure on ${operation}:${targetPath}`);
    }
  }

  function createDocRef(docPath) {
    const segments = docPath.split('/');
    const id = segments[segments.length - 1];

    return {
      id,
      path: docPath,
      collection(subName) {
        return createCollectionRef(`${docPath}/${subName}`);
      },
      async get() {
        maybeFail('get', docPath);
        return makeDocSnapshot(id, store.get(docPath));
      },
      async set(data) {
        maybeFail('set', docPath);
        store.set(docPath, deepClone(data));
      },
      async create(data) {
        maybeFail('create', docPath);
        if (store.has(docPath)) {
          const err = new Error(`Document already exists: ${docPath}`);
          err.code = 6;
          throw err;
        }
        store.set(docPath, deepClone(data));
      },
    };
  }

  function createQuery(collectionPath, { filters = [], orderByField = null, orderDir = 'asc', limitCount = null } = {}) {
    return {
      where(field, op, value) {
        return createQuery(collectionPath, {
          filters: [...filters, { field, op, value }],
          orderByField,
          orderDir,
          limitCount,
        });
      },
      orderBy(field, direction = 'asc') {
        return createQuery(collectionPath, {
          filters,
          orderByField: field,
          orderDir: direction,
          limitCount,
        });
      },
      limit(count) {
        return createQuery(collectionPath, {
          filters,
          orderByField,
          orderDir,
          limitCount: count,
        });
      },
      async get() {
        maybeFail('query', collectionPath);
        const prefix = `${collectionPath}/`;
        const expectedDepth = collectionPath.split('/').length + 1;
        let entries = [];

        for (const [key, value] of store.entries()) {
          if (!key.startsWith(prefix)) continue;
          const parts = key.split('/');
          if (parts.length !== expectedDepth) continue;
          const id = parts[parts.length - 1];
          const matches = filters.every(({ field, op, value: expected }) => {
            if (op === '==') return value[field] === expected;
            throw new Error(`Unsupported mock query operator: ${op}`);
          });
          if (matches) {
            entries.push({ id, data: deepClone(value) });
          }
        }

        if (orderByField) {
          entries.sort((a, b) => {
            const av = a.data[orderByField];
            const bv = b.data[orderByField];
            if (av === bv) return 0;
            const cmp = av < bv ? -1 : 1;
            return orderDir === 'desc' ? -cmp : cmp;
          });
        }

        if (typeof limitCount === 'number') {
          entries = entries.slice(0, limitCount);
        }

        return {
          docs: entries.map((entry) => makeDocSnapshot(entry.id, entry.data)),
        };
      },
    };
  }

  function createCollectionRef(collectionPath) {
    const query = createQuery(collectionPath);
    return {
      ...query,
      doc(id) {
        return createDocRef(`${collectionPath}/${id}`);
      },
      async add(data) {
        maybeFail('add', collectionPath);
        autoId += 1;
        const id = `doc-${autoId}`;
        const docPath = `${collectionPath}/${id}`;
        store.set(docPath, deepClone(data));
        return createDocRef(docPath);
      },
    };
  }

  return {
    store,
    getTransactionCount: () => transactionCount,
    collection(name) {
      return createCollectionRef(name);
    },
    async runTransaction(updateFn) {
      transactionCount += 1;
      maybeFail('runTransaction', 'transaction');

      const stagedOps = [];
      const transaction = {
        async get(docRef) {
          maybeFail('txGet', docRef.path);
          return makeDocSnapshot(docRef.id, store.get(docRef.path));
        },
        set(docRef, data) {
          stagedOps.push({ type: 'set', path: docRef.path, data: deepClone(data) });
        },
        create(docRef, data) {
          stagedOps.push({ type: 'create', path: docRef.path, data: deepClone(data) });
        },
      };

      const result = await updateFn(transaction);

      // Validate staged creates before committing atomically
      for (const op of stagedOps) {
        if (op.type === 'create' && store.has(op.path)) {
          const err = new Error(`Document already exists: ${op.path}`);
          err.code = 6;
          throw err;
        }
      }
      for (const op of stagedOps) {
        store.set(op.path, op.data);
      }

      return result;
    },
  };
}

export function createMockAuth(tokens = {}) {
  const calls = [];

  return {
    calls,
    async verifyIdToken(token, checkRevoked) {
      calls.push({ token, checkRevoked });
      const entry = tokens[token];
      if (!entry) {
        throw new Error('Firebase ID token has invalid signature.');
      }
      if (entry.revoked && checkRevoked) {
        const err = new Error('Firebase ID token has been revoked.');
        err.code = 'auth/id-token-revoked';
        throw err;
      }
      if (entry.expired) {
        const err = new Error('Firebase ID token has expired.');
        err.code = 'auth/id-token-expired';
        throw err;
      }
      return { ...entry.claims };
    },
  };
}

export const silentLogger = {
  log() {},
  warn() {},
  error() {},
};
