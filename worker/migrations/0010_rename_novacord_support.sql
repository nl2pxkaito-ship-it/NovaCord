UPDATE communities
SET community_json = json_set(community_json, '$.name', 'Novacord Officiel'),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'novacord-support';
