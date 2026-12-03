import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';
import { defineSecret, defineString } from 'firebase-functions/params';
import { error as logError } from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { AccessToken, TrackSource } from 'livekit-server-sdk';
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
export const recordLoginIp = onCall(async (request) => {
    const uid = requireAuthenticatedUid(request);
    const ip = request.rawRequest.ip;
    if (typeof ip !== 'string' || isIP(ip) === 0) {
        throw new HttpsError('unavailable', 'L’adresse IP de cette connexion ne peut pas être déterminée.');
    }
    await db.collection('staffPrivateAccounts').doc(uid).set({
        lastIp: ip,
        ipUpdatedAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    return { recorded: true };
});
export const getStaffAccountDetails = onCall(async (request) => {
    requireStaff(request);
    const targetUid = typeof request.data?.targetUid === 'string' ? request.data.targetUid.trim() : '';
    if (!targetUid || targetUid.length > 128) {
        throw new HttpsError('invalid-argument', 'Identifiant Firebase cible invalide.');
    }
    let user;
    try {
        user = await getAuth().getUser(targetUid);
    }
    catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', 'Aucun compte Firebase ne correspond à cet identifiant.');
        }
        logError('getStaffAccountDetails could not load the Firebase Auth account.', { error });
        throw new HttpsError('internal', 'Impossible de charger les informations privées du compte.');
    }
    const privateRef = db.collection('staffPrivateAccounts').doc(targetUid);
    const privateSnapshot = await privateRef.get();
    const privateData = privateSnapshot.data();
    const expiresAt = privateData?.expiresAt;
    if (!(expiresAt instanceof Timestamp) || expiresAt.toMillis() <= Date.now()) {
        if (privateSnapshot.exists)
            await privateRef.delete();
        return { email: user.email ?? '', lastIp: null, ipUpdatedAt: null };
    }
    return {
        email: user.email ?? '',
        lastIp: typeof privateData?.lastIp === 'string' ? privateData.lastIp : null,
        ipUpdatedAt: privateData?.ipUpdatedAt instanceof Timestamp
            ? privateData.ipUpdatedAt.toDate().toISOString()
            : null,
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
export const createDirectCallVoiceToken = onCall({ secrets: [liveKitApiKey, liveKitApiSecret] }, async (request) => {
    const uid = requireAuthenticatedUid(request);
    const callId = typeof request.data?.callId === 'string' ? request.data.callId.trim() : '';
    if (!callId || callId.length > 258) {
        throw new HttpsError('invalid-argument', 'Identifiant d’appel invalide.');
    }
    const callSnapshot = await db.collection('directCalls').doc(callId).get();
    const call = callSnapshot.data();
    if (!callSnapshot.exists
        || call?.status !== 'accepted'
        || !Array.isArray(call.memberUids)
        || call.memberUids.length !== 2
        || call.memberUids.some((memberUid) => typeof memberUid !== 'string')
        || call.memberUids[0] === call.memberUids[1]
        || !call.memberUids.includes(uid)
        || callId !== [...call.memberUids].sort().join('__')
        || ![call.callerUid, call.calleeUid].every((memberUid) => call.memberUids.includes(memberUid))
        || typeof call.roomName !== 'string'
        || !/^[A-Za-z0-9_-]{16,64}$/.test(call.roomName)
        || !(call.createdAt instanceof Timestamp)
        || call.createdAt.toMillis() < Date.now() - 15 * 60 * 1000) {
        throw new HttpsError('permission-denied', 'Cet appel n’est pas actif ou ne t’est pas destiné.');
    }
    const [firstUid, secondUid] = call.memberUids;
    const friendshipPaths = [
        `users/${firstUid}/friends/${secondUid}`,
        `users/${secondUid}/friends/${firstUid}`,
    ];
    const blockedPaths = [
        `users/${firstUid}/blocked/${secondUid}`,
        `users/${secondUid}/blocked/${firstUid}`,
    ];
    const relationshipSnapshots = await Promise.all([
        ...friendshipPaths.map((path) => db.doc(path).get()),
        ...blockedPaths.map((path) => db.doc(path).get()),
    ]);
    if (!relationshipSnapshots[0].exists || !relationshipSnapshots[1].exists
        || relationshipSnapshots[2].exists || relationshipSnapshots[3].exists) {
        throw new HttpsError('permission-denied', 'Les appels sont réservés aux amis qui ne se sont pas bloqués.');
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
        logError('LiveKit configuration is unavailable for a direct call.', { error });
        throw new HttpsError('failed-precondition', 'Le service vocal n’est pas configuré. Renseigne LIVEKIT_URL et les secrets LIVEKIT_API_KEY et LIVEKIT_API_SECRET.');
    }
    if (!/^wss:\/\/[^\s]+$/i.test(url) || !apiKey || !apiSecret) {
        throw new HttpsError('failed-precondition', 'La configuration LiveKit est invalide ou incomplète.');
    }
    const token = new AccessToken(apiKey, apiSecret, {
        identity: randomUUID(),
        name: uid === call.callerUid && typeof call.callerName === 'string'
            ? call.callerName.slice(0, 48)
            : 'Membre NovaCord',
        ttl: '2h',
    });
    token.addGrant({
        roomJoin: true,
        room: call.roomName,
        canPublish: true,
        canPublishSources: [TrackSource.MICROPHONE],
        canSubscribe: true,
        canPublishData: false,
    });
    return { serverUrl: url, token: await token.toJwt() };
});
export const purgeExpiredPrivateData = onSchedule({ schedule: 'every 1 hours', timeZone: 'Etc/UTC' }, async () => {
    let expiredAccounts;
    do {
        expiredAccounts = await db.collection('staffPrivateAccounts')
            .where('expiresAt', '<=', Timestamp.now())
            .limit(500)
            .get();
        if (expiredAccounts.empty)
            break;
        const batch = db.batch();
        expiredAccounts.docs.forEach((document) => batch.delete(document.ref));
        await batch.commit();
    } while (expiredAccounts.size === 500);
    let expiredCalls;
    do {
        expiredCalls = await db.collection('directCalls')
            .where('createdAt', '<=', Timestamp.fromMillis(Date.now() - 24 * 60 * 60 * 1000))
            .limit(500)
            .get();
        if (expiredCalls.empty)
            break;
        const batch = db.batch();
        expiredCalls.docs.forEach((document) => batch.delete(document.ref));
        await batch.commit();
    } while (expiredCalls.size === 500);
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
