function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function applyFieldOps(target, updates) {
    const out = { ...target };
    for (const [k, v] of Object.entries(updates)) {
        if (v && typeof v === 'object' && v.__op === 'arrayUnion') {
            const arr = Array.isArray(out[k]) ? [...out[k]] : [];
            if (!arr.includes(v.value)) arr.push(v.value);
            out[k] = arr;
        } else if (v && typeof v === 'object' && v.__op === 'increment') {
            out[k] = Number(out[k] || 0) + Number(v.value || 0);
        } else {
            out[k] = v instanceof Date ? v.toISOString() : clone(v);
        }
    }
    return out;
}

function createMockFirestore() {
    const collections = new Map();
    let autoCounter = 0;

    function getColMap(name) {
        if (!collections.has(name)) collections.set(name, new Map());
        return collections.get(name);
    }

    function makeDocSnap(id, data) {
        return {
            id,
            exists: data !== undefined,
            data: () => (data !== undefined ? clone(data) : undefined),
        };
    }

    function makeQuery(colName, filters = [], limitVal = null) {
        return {
            where(field, op, value) {
                return makeQuery(colName, [...filters, { field, op, value }], limitVal);
            },
            limit(n) {
                return makeQuery(colName, filters, n);
            },
            orderBy() {
                return makeQuery(colName, filters, limitVal);
            },
            async get() {
                const col = getColMap(colName);
                let docs = Array.from(col.entries()).map(([id, data]) => makeDocSnap(id, data));
                for (const f of filters) {
                    if (f.op === '==') {
                        docs = docs.filter((d) => d.data()[f.field] === f.value);
                    }
                }
                if (limitVal !== null) docs = docs.slice(0, limitVal);
                return {
                    empty: docs.length === 0,
                    size: docs.length,
                    docs,
                    forEach(cb) {
                        docs.forEach(cb);
                    },
                };
            },
        };
    }

    const db = {
        collection(name) {
            const col = getColMap(name);
            const baseQuery = makeQuery(name);
            return {
                ...baseQuery,
                doc(id) {
                    return {
                        async get() {
                            return makeDocSnap(id, col.get(id));
                        },
                        async set(data, opts = {}) {
                            const prev = opts.merge ? (col.get(id) || {}) : {};
                            col.set(id, applyFieldOps(prev, data));
                        },
                        async update(data) {
                            if (!col.has(id)) throw new Error(`Document ${name}/${id} does not exist`);
                            col.set(id, applyFieldOps(col.get(id), data));
                        },
                        async delete() {
                            col.delete(id);
                        },
                    };
                },
                async add(data) {
                    autoCounter += 1;
                    const id = `${name}_${autoCounter}`;
                    col.set(id, applyFieldOps({}, data));
                    return { id };
                },
            };
        },
        async runTransaction(fn) {
            const tx = {
                get: (docRef) => docRef.get(),
                set: (docRef, data, opts) => docRef.set(data, opts),
                update: (docRef, data) => docRef.update(data),
            };
            return fn(tx);
        },
    };

    return db;
}

function createMockAuth(tokenToUserMap = {}) {
    return {
        async verifyIdToken(token) {
            if (!tokenToUserMap[token]) {
                throw new Error('Invalid mock token');
            }
            return tokenToUserMap[token];
        },
    };
}

module.exports = { createMockFirestore, createMockAuth };
