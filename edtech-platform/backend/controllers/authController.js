const studentModel = require('../../database/students/studentProfile');
const { getDb, getAuth } = require('../config/firebase');

const PROMO_REFERRAL_CODES = new Set([
    'NAVIN3130',
    'JOEL204',
    'SURYA552',
    'PRAVEEN692',
    'MANIKANTA849',
    'SATISH730',
    'SKILLTRIX100',
    'WELCOME100',
]);

function generateReferralCode(displayName = 'USER', phone = '') {
    const cleanName = String(displayName || 'USER')
        .split(' ')[0]
        .toUpperCase()
        .replace(/[^A-Z]/g, '') || 'USER';
    const digits = String(phone || '').replace(/\D/g, '');
    const suffix = digits.length >= 3 ? digits.slice(-3) : String(Math.floor(100 + Math.random() * 900));
    return `${cleanName}${suffix}`;
}

async function isReferralCodeValid(code, currentUid = null) {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) return { valid: false, reason: 'Empty code' };

    if (PROMO_REFERRAL_CODES.has(normalized)) {
        return { valid: true, code: normalized, type: 'promo', discount: 100 };
    }

    const owner = await studentModel.getStudentByReferralCode(normalized);
    if (!owner) {
        return { valid: false, reason: 'Referral code not found.' };
    }
    if (currentUid && owner.uid === currentUid) {
        return { valid: false, reason: 'You cannot apply your own referral code.' };
    }

    return { valid: true, code: normalized, type: 'student', ownerUid: owner.uid, discount: 100 };
}

/**
 * Registers or syncs the authenticated Firebase user in the students collection.
 */
exports.registerUser = async (req, res) => {
    try {
        const uid = req.user.uid;
        const email = req.user.email || req.body.email;
        if (!uid || !email) {
            return res.status(400).json({ error: 'Authenticated user email is required.' });
        }

        const existing = await studentModel.getStudentProfile(uid);
        const displayName = (req.body.displayName || req.user.name || existing?.displayName || 'Student').trim();
        const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : (existing?.phone || null);
        const rawAppliedRef = req.body.appliedReferral ? String(req.body.appliedReferral).trim().toUpperCase() : null;

        let validAppliedReferral = existing?.appliedReferral || null;
        if (rawAppliedRef && !validAppliedReferral) {
            const refCheck = await isReferralCodeValid(rawAppliedRef, uid);
            if (refCheck.valid) validAppliedReferral = refCheck.code;
        }

        if (existing) {
            const updates = { displayName };
            if (phone && !existing.phone) updates.phone = phone;
            if (!existing.myReferralCode && phone) {
                updates.myReferralCode = generateReferralCode(displayName, phone);
            }
            if (validAppliedReferral && !existing.appliedReferral) {
                updates.appliedReferral = validAppliedReferral;
            }
            const updated = await studentModel.updateStudentProfile(uid, updates);
            return res.status(200).json({ message: 'User profile synced', data: updated });
        }

        const studentId = await studentModel.generateNextStudentId();
        const myReferralCode = phone ? generateReferralCode(displayName, phone) : generateReferralCode(displayName, '');

        const newStudent = await studentModel.createStudentProfile(uid, {
            uid,
            email,
            displayName,
            phone: phone || null,
            studentId,
            role: 'student',
            enrolledCourses: [],
            certificates: [],
            appliedReferral: validAppliedReferral,
            myReferralCode,
            averageScore: 0,
            rank: 'Pending',
        });

        return res.status(201).json({ message: 'User registered successfully', data: newStudent });
    } catch (error) {
        console.error('Registration error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Registration failed', ...(isProd ? {} : { details: error.message }) });
    }
};

/**
 * Fetches authenticated user profile (creates default student record if needed).
 */
exports.getUserProfile = async (req, res) => {
    try {
        const uid = req.user.uid;
        let profile = await studentModel.getStudentProfile(uid);

        if (!profile) {
            const studentId = await studentModel.generateNextStudentId();
            const displayName = req.user.name || req.user.email?.split('@')[0] || 'Student';
            profile = await studentModel.createStudentProfile(uid, {
                uid,
                email: req.user.email || '',
                displayName,
                phone: req.user.phone_number || null,
                studentId,
                role: req.user.role || 'student',
                enrolledCourses: [],
                certificates: [],
                myReferralCode: generateReferralCode(displayName, ''),
                averageScore: 0,
                rank: 'Pending',
            });
        }

        return res.status(200).json({ data: profile });
    } catch (error) {
        console.error('Profile fetch error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to fetch profile', ...(isProd ? {} : { details: error.message }) });
    }
};

/**
 * Updates editable profile fields (displayName, phone, photoUrl, referral code).
 */
exports.updateUserProfile = async (req, res) => {
    try {
        const uid = req.user.uid;
        const existing = await studentModel.getStudentProfile(uid);
        if (!existing) {
            return res.status(404).json({ error: 'User profile not found.' });
        }

        const updates = {};
        if (req.body.displayName && String(req.body.displayName).trim()) {
            updates.displayName = String(req.body.displayName).trim();
        }
        if (req.body.phone !== undefined) {
            const cleanedPhone = String(req.body.phone).trim();
            updates.phone = cleanedPhone || null;
            if (cleanedPhone && (!existing.myReferralCode || existing.phone !== cleanedPhone)) {
                updates.myReferralCode = generateReferralCode(updates.displayName || existing.displayName, cleanedPhone);
            }
        }
        if (req.body.photoUrl !== undefined) {
            const rawPhoto = String(req.body.photoUrl || '').trim();
            if (!rawPhoto) {
                updates.photoUrl = null;
            } else {
                let parsedUrl;
                try {
                    parsedUrl = new URL(rawPhoto);
                } catch (_) {
                    return res.status(400).json({ error: 'Photo URL must be a valid http(s) URL.' });
                }
                if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
                    return res.status(400).json({ error: 'Photo URL must use http:// or https://.' });
                }
                updates.photoUrl = parsedUrl.href;
            }
        }
        if (req.body.appliedReferral && !existing.appliedReferral) {
            const check = await isReferralCodeValid(req.body.appliedReferral, uid);
            if (!check.valid) {
                return res.status(400).json({ error: check.reason });
            }
            updates.appliedReferral = check.code;
        }

        const updated = await studentModel.updateStudentProfile(uid, updates);
        return res.status(200).json({ message: 'Profile updated successfully', data: updated });
    } catch (error) {
        console.error('Profile update error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to update profile', ...(isProd ? {} : { details: error.message }) });
    }
};

/**
 * Validates a referral code for checkout/signup.
 */
exports.validateReferral = async (req, res) => {
    try {
        const { code } = req.params;
        const result = await isReferralCodeValid(code, req.user?.uid || null);
        if (!result.valid) {
            return res.status(404).json({ valid: false, error: result.reason });
        }
        return res.status(200).json({ valid: true, code: result.code, discount: result.discount });
    } catch (error) {
        console.error('Referral validation error:', error);
        return res.status(500).json({ error: 'Failed to validate referral code' });
    }
};

exports.deleteMyAccount = async (req, res) => {
    try {
        const uid = req.user.uid;
        const db = getDb();
        if (!db) {
            return res.status(503).json({ error: 'Database not initialized.' });
        }

        await db.collection('students').doc(uid).delete();
        await db.collection('users').doc(uid).delete().catch(() => {});
        await db.collection('leaderboard').doc(uid).delete().catch(() => {});
        const authClient = getAuth();
        if (authClient && typeof authClient.deleteUser === 'function') {
            try {
                await authClient.deleteUser(uid);
            } catch (authErr) {
                if (authErr?.code !== 'auth/user-not-found') {
                    console.warn('Auth deleteUser warning:', authErr.message);
                }
            }
        }

        return res.status(200).json({ message: 'Your SkillTrix account and profile data have been deleted.' });
    } catch (error) {
        console.error('Account deletion error:', error);
        return res.status(500).json({ error: 'Failed to delete account.' });
    }
};

exports.PROMO_REFERRAL_CODES = PROMO_REFERRAL_CODES;
exports.isReferralCodeValid = isReferralCodeValid;
exports.generateReferralCode = generateReferralCode;
