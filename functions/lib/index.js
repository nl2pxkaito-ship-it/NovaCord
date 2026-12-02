import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';
import { defineSecret, defineString } from 'firebase-functions/params';
import { error as logError } from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { AccessToken } from 'livekit-server-sdk';
import { getAccountStatusLevel } from './accountStatus.js';
initializeApp();
const db = getFirestore();
const ownerUid = defineString('NOVACORD_OWNER_UID');
const liveKitUrl = defineString('LIVEKIT_URL');
const liveKitApiKey = defineSecret('LIVEKIT_API_KEY');
const liveKitApiSecret = defineSecret('LIVEKIT_API_SECRET');
const activeWarningLimit = 4;
function requireAuthenticatedUid(request) {
    const uid = request.auth?.uid;
    if (!uid)
        throw new HttpsError('unauthenticated', 'Connecte-toi pour continuer.');
    return uid;
}
function requireStaff(request) {
    const uid = requireAuthenticatedUid(request);
    if (uid !== ownerUid.value() && request.auth?.token.staff !== true) {
        throw new HttpsError('permission-denied', 'Une autorisation staff est nécessaire.');
    }
    return uid;
}
function readModerationAction(data) {
    if (typeof data !== 'object' || data === null) {
        throw new HttpsError('invalid-argument', 'Action de modération invalide.');
    }
    const input = data;
    const targetUid = typeof input.targetUid === 'string' ? input.targetUid.trim() : '';
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    const infractionId = typeof input.infractionId === 'string' ? input.infractionId.trim() : '';
    const action = input.action;
    if (!targetUid || targetUid.length > 128) {
        throw new HttpsError('invalid-argument', 'Identifiant Firebase cible invalide.');
    }
    if (action !== 'warning' && action !== 'suspend' && action !== 'expire-warning') {
        throw new HttpsError('invalid-argument', 'Action de modération inconnue.');
    }
    if (action !== 'expire-warning' && (!reason || reason.length > 500)) {
        throw new HttpsError('invalid-argument', 'Le motif doit contenir entre 1 et 500 caractères.');
    }
    if (action === 'expire-warning' && !infractionId) {
        throw new HttpsError('invalid-argument', 'Sélectionne un avertissement actif à expirer.');
    }
    return { targetUid, action, reason, infractionId };
}
function toIsoString(value) {
    return value instanceof Timestamp ? value.toDate().toISOString() : '';
}
export const getAccountStatus = onCall(async (request) => {
    const callerUid = requireAuthenticatedUid(request);
    const targetUid = typeof request.data?.targetUid === 'string' ? request.data.targetUid.trim() : callerUid;
    if (!targetUid || targetUid.length > 128) {
        throw new HttpsError('invalid-argument', 'Identifiant Firebase cible invalide.');
    }
    if (targetUid !== callerUid)
        requireStaff(request);
    const uid = targetUid;
    const accountRef = db.collection('accountStatuses').doc(uid);
    const [accountSnapshot, infractionsSnapshot] = await Promise.all([
        accountRef.get(),
        accountRef.collection('infractions').orderBy('createdAt', 'desc').get(),
    ]).catch((error) => {
        logError('getAccountStatus could not read Firestore.', { error });
        throw new HttpsError('unavailable', 'Le statut ne peut pas être lu dans Firestore. Vérifie que la base Firestore est activée dans ce projet Firebase.');
    });
    const account = accountSnapshot.data();
    const activeWarnings = typeof account?.activeWarnings === 'number' ? account.activeWarnings : 0;
    const permanentlySuspended = account?.permanentlySuspended === true;
    return {
        level: getAccountStatusLevel(activeWarnings, permanentlySuspended),
        activeWarnings,
        permanentlySuspended,
        infractions: infractionsSnapshot.docs.map((document) => {
            const infraction = document.data();
            return {
                id: document.id,
                type: infraction.type === 'suspension' ? 'suspension' : 'warning',
                reason: typeof infraction.reason === 'string' ? infraction.reason : '',
                active: infraction.active === true,
                createdAt: toIsoString(infraction.createdAt),
                expiredAt: toIsoString(infraction.expiredAt),
            };
        }),
    };
});
export const createVoiceToken = onCall({ secrets: [liveKitApiKey, liveKitApiSecret] }, async (request) => {
    requireAuthenticatedUid(request);
    const roomName = typeof request.data?.roomName === 'string' ? request.data.roomName.trim() : '';
    const displayName = typeof request.data?.displayName === 'string'
        ? request.data.displayName.trim().slice(0, 48)
        : '';
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(roomName)) {
        throw new HttpsError('invalid-argument', 'Le code du salon vocal est invalide.');
    }
    let url;
    let apiKey;
    let apiSecret;
    try {
        url = liveKitUrl.value().trim();
        apiKey = liveKitApiKey.value().trim();
        apiSecret = liveKitApiSecret.value().trim();
    }
    catch (error) {
        logError('LiveKit configuration is unavailable.', { error });
        throw new HttpsError('failed-precondition', 'Le service vocal n’est pas configuré. Renseigne LIVEKIT_URL et les secrets LIVEKIT_API_KEY et LIVEKIT_API_SECRET.');
    }
    if (!/^wss:\/\/[^\s]+$/i.test(url)) {
        throw new HttpsError('failed-precondition', 'L’URL LiveKit doit commencer par wss://.');
    }
    if (!apiKey || !apiSecret) {
        throw new HttpsError('failed-precondition', 'Les secrets LIVEKIT_API_KEY et LIVEKIT_API_SECRET doivent être configurés pour activer le vocal.');
    }
    const token = new AccessToken(apiKey, apiSecret, {
        identity: randomUUID(),
        name: displayName || 'Membre NovaCord',
        ttl: '2h',
    });
    token.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
    });
    return { serverUrl: url, token: await token.toJwt() };
});
export const moderateAccount = onCall(async (request) => {
    const staffUid = requireStaff(request);
    const { targetUid, action, reason, infractionId } = readModerationAction(request.data);
    const configuredOwnerUid = ownerUid.value();
    if (targetUid === configuredOwnerUid) {
        throw new HttpsError('failed-precondition', 'Le compte Owner ne peut pas être suspendu par le panneau staff.');
    }
    try {
        await getAuth().getUser(targetUid);
    }
    catch (error) {
        if (typeof error === 'object'
            && error !== null
            && 'code' in error
            && error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', 'Aucun compte Firebase ne correspond à cet identifiant.');
        }
        console.error('Impossible de vérifier le compte Firebase cible.', error);
        throw new HttpsError('internal', 'Impossible de vérifier le compte cible. Réessaie plus tard.');
    }
    const accountRef = db.collection('accountStatuses').doc(targetUid);
    const newInfractionRef = accountRef.collection('infractions').doc();
    const logRef = db.collection('moderationAudit').doc();
    let shouldDisableAccount = false;
    let resultingWarnings = 0;
    await db.runTransaction(async (transaction) => {
        const accountSnapshot = await transaction.get(accountRef);
        const account = accountSnapshot.data();
        const currentWarnings = typeof account?.activeWarnings === 'number' ? account.activeWarnings : 0;
        const alreadySuspended = account?.permanentlySuspended === true;
        if (alreadySuspended && action === 'warning') {
            throw new HttpsError('failed-precondition', 'Ce compte est déjà suspendu définitivement.');
        }
        let activeWarnings = currentWarnings;
        let permanentlySuspended = alreadySuspended;
        let auditInfractionId;
        if (action === 'warning') {
            activeWarnings += 1;
            auditInfractionId = newInfractionRef.id;
            transaction.set(newInfractionRef, {
                type: 'warning',
                reason,
                active: true,
                actorUid: staffUid,
                createdAt: FieldValue.serverTimestamp(),
            });
            permanentlySuspended ||= activeWarnings >= activeWarningLimit;
        }
        else if (action === 'suspend') {
            permanentlySuspended = true;
            if (!alreadySuspended) {
                auditInfractionId = newInfractionRef.id;
                transaction.set(newInfractionRef, {
                    type: 'suspension',
                    reason,
                    active: true,
                    actorUid: staffUid,
                    createdAt: FieldValue.serverTimestamp(),
                });
            }
        }
        else {
            const infractionRef = accountRef.collection('infractions').doc(infractionId);
            const infractionSnapshot = await transaction.get(infractionRef);
            const infraction = infractionSnapshot.data();
            if (!infractionSnapshot.exists || infraction?.type !== 'warning' || infraction.active !== true) {
                throw new HttpsError('failed-precondition', 'Cet avertissement est introuvable ou déjà expiré.');
            }
            activeWarnings = Math.max(0, activeWarnings - 1);
            transaction.update(infractionRef, {
                active: false,
                expiredAt: FieldValue.serverTimestamp(),
                expiredBy: staffUid,
            });
            auditInfractionId = infractionId;
        }
        shouldDisableAccount = permanentlySuspended;
        resultingWarnings = activeWarnings;
        transaction.set(accountRef, {
            activeWarnings,
            permanentlySuspended,
            level: getAccountStatusLevel(activeWarnings, permanentlySuspended),
            updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        transaction.set(logRef, {
            actorUid: staffUid,
            targetUid,
            action,
            reason: reason || 'Avertissement expiré par le staff.',
            ...(auditInfractionId ? { infractionId: auditInfractionId } : {}),
            createdAt: FieldValue.serverTimestamp(),
        });
    });
    if (shouldDisableAccount) {
        try {
            await getAuth().updateUser(targetUid, { disabled: true });
            await getAuth().revokeRefreshTokens(targetUid);
        }
        catch (error) {
            console.error('Le statut est enregistré, mais Firebase Auth n’a pas pu désactiver le compte.', error);
            throw new HttpsError('internal', 'La sanction est enregistrée, mais la désactivation Firebase a échoué. Contacte l’administrateur.');
        }
    }
    return {
        level: getAccountStatusLevel(resultingWarnings, shouldDisableAccount),
        permanentlySuspended: shouldDisableAccount,
    };
});
