UPDATE communities
SET community_json = json_set(community_json, '$.activeBoostLevel', 3),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'novacord-support';

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-01', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-02', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-03', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-04', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-05', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-06', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-07', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-08', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-09', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-10', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-11', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-12', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-13', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');

INSERT OR IGNORE INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT 'support-system-boost-14', 1, 'novacord-support', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE EXISTS (SELECT 1 FROM communities WHERE id = 'novacord-support');
