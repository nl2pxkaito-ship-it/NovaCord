CREATE TABLE community_boost_allocations (
  firebase_uid TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (firebase_uid, slot)
);

CREATE INDEX community_boost_allocations_by_server
  ON community_boost_allocations (community_id, firebase_uid);

WITH ranked_boosts AS (
  SELECT
    community_id,
    firebase_uid,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY firebase_uid
      ORDER BY created_at, community_id
    ) AS slot
  FROM community_boosts
)
INSERT INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
SELECT firebase_uid, slot, community_id, created_at
FROM ranked_boosts
WHERE slot <= 3;

DROP TABLE community_boosts;
