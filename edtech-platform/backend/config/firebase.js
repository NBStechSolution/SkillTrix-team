const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

let initialized = admin.apps.length > 0;

if (!initialized && process.env.NODE_ENV !== 'test') {
    try {
        const keyPath = path.join(__dirname, '..', 'serviceAccountKey.json');
        const doubleExtKeyPath = path.join(__dirname, '..', 'serviceAccountKey.json.json');
        const resolvedLocalKey = fs.existsSync(keyPath)
            ? keyPath
            : (fs.existsSync(doubleExtKeyPath) ? doubleExtKeyPath : null);

        if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON.includes('your_')) {
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
            if (serviceAccount.private_key) {
                serviceAccount.private_key = String(serviceAccount.private_key).replace(/\\n/g, '\n');
            }
            if (!admin.apps.length) {
                admin.initializeApp({
                    credential: admin.credential.cert(serviceAccount),
                    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.firebasestorage.app`,
                });
            }
            initialized = admin.apps.length > 0;
            console.log('Firebase Admin initialized from FIREBASE_SERVICE_ACCOUNT_JSON.');
        } else if (
            process.env.FIREBASE_PROJECT_ID &&
            process.env.FIREBASE_CLIENT_EMAIL &&
            process.env.FIREBASE_PRIVATE_KEY &&
            !process.env.FIREBASE_PROJECT_ID.includes('your_') &&
            !process.env.FIREBASE_PRIVATE_KEY.includes('your_private_key')
        ) {
            const privateKey = process.env.FIREBASE_PRIVATE_KEY
                .replace(/^"|"$/g, '')
                .replace(/\\n/g, '\n');

            if (!admin.apps.length) {
                admin.initializeApp({
                    credential: admin.credential.cert({
                        projectId: process.env.FIREBASE_PROJECT_ID,
                        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                        privateKey,
                    }),
                    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${process.env.FIREBASE_PROJECT_ID}.firebasestorage.app`,
                });
            }
            initialized = admin.apps.length > 0;
            console.log('Firebase Admin initialized from environment variables.');
        } else if (resolvedLocalKey) {
            const serviceAccount = require(resolvedLocalKey);
            if (!admin.apps.length) {
                admin.initializeApp({
                    credential: admin.credential.cert(serviceAccount),
                    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.firebasestorage.app`,
                });
            }
            initialized = admin.apps.length > 0;
            console.log(`Firebase Admin initialized from ${path.basename(resolvedLocalKey)} (project: ${serviceAccount.project_id}).`);
        } else {
            console.warn('Firebase Admin credentials not configured; running without Firebase connection.');
        }
    } catch (error) {
        console.error('Firebase Initialization Error:', error.message);
    }
}

if (
    process.env.NODE_ENV !== 'test' &&
    (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)
) {
    console.warn('Warning: Firebase emulator host variable is active outside test environment.');
}

const defaultDb = initialized ? admin.firestore() : null;
const defaultAuth = initialized ? admin.auth() : null;
const defaultStorage = initialized ? admin.storage() : null;

let activeDb = defaultDb;
let activeAuth = defaultAuth;
let activeStorage = defaultStorage;

function getDb() {
    return activeDb;
}

function getAuth() {
    return activeAuth;
}

function getStorage() {
    return activeStorage;
}

function setTestAdapters(adapters = {}) {
    if ('db' in adapters) activeDb = adapters.db;
    if ('auth' in adapters) activeAuth = adapters.auth;
    if ('storage' in adapters) activeStorage = adapters.storage;
}

function resetAdapters() {
    activeDb = defaultDb;
    activeAuth = defaultAuth;
    activeStorage = defaultStorage;
}

function isFirebaseReady() {
    return Boolean(activeDb && activeAuth);
}

function serverTimestamp() {
    if (admin && admin.firestore && admin.firestore.FieldValue && activeDb === defaultDb && initialized) {
        return admin.firestore.FieldValue.serverTimestamp();
    }
    return new Date();
}

function arrayUnion(value) {
    if (admin && admin.firestore && admin.firestore.FieldValue && activeDb === defaultDb && initialized) {
        return admin.firestore.FieldValue.arrayUnion(value);
    }
    return { __op: 'arrayUnion', value };
}

function incrementValue(n) {
    if (admin && admin.firestore && admin.firestore.FieldValue && activeDb === defaultDb && initialized) {
        return admin.firestore.FieldValue.increment(n);
    }
    return { __op: 'increment', value: n };
}

module.exports = {
    admin,
    db: defaultDb,
    auth: defaultAuth,
    storage: defaultStorage,
    getDb,
    getAuth,
    getStorage,
    setTestAdapters,
    resetAdapters,
    isFirebaseReady,
    serverTimestamp,
    arrayUnion,
    incrementValue,
};
