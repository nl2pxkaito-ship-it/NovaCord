CREATE TABLE community_boost_allocations_owner_unlimited (
  firebase_uid TEXT NOT NULL,
  slot INTEGER NOT NULL,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (firebase_uid, slot)
);

CREATE INDEX community_boost_allocations_owner_unlimited_by_server
  ON community_boost_allocations_owner_unlimited (community_id, firebase_uid);

INSERT INTO community_boost_allocations_owner_unlimited (firebase_uid, slot, community_id, created_at)
SELECT firebase_uid, slot, community_id, created_at
FROM community_boost_allocations;

DROP TABLE community_boost_allocations;
ALTER TABLE community_boost_allocations_owner_unlimited RENAME TO community_boost_allocations;
