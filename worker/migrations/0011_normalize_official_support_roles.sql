UPDATE community_members
SET role_ids_json = CASE
  WHEN json_valid(role_ids_json) THEN (
    SELECT json_group_array(role_id)
    FROM (
      SELECT DISTINCT
        CASE WHEN assigned_role.value = 'official-owner' THEN 'support-founder' ELSE assigned_role.value END AS role_id
      FROM json_each(role_ids_json) AS assigned_role
    )
  )
  ELSE '["support-founder"]'
END
WHERE community_id = 'novacord-support';

INSERT OR IGNORE INTO community_members (
  community_id,
  firebase_uid,
  display_name,
  username,
  role_ids_json,
  joined_at
)
SELECT
  'novacord-support',
  owner_uid,
  'Novacord',
  'novacord',
  '["support-founder"]',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM communities
WHERE id = 'novacord-support';
