CREATE TABLE global_staff_audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  actor_uid TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX global_staff_audit_by_target
  ON global_staff_audit_logs (target_type, target_id, created_at DESC);

INSERT OR IGNORE INTO communities (id, owner_uid, community_json, created_at, updated_at)
VALUES (
  'novacord-official',
  '60Px00unZucT52b2DDAONEsqNj32',
  '{"id":"novacord-official","name":"NovaCord Officiel","color":"#806cff","description":"Le serveur officiel de la communauté NovaCord.","channels":[{"id":"official-announcements","name":"annonces","type":"text"},{"id":"official-general","name":"général","type":"text"}],"roles":[{"id":"official-owner","name":"Owner","color":"#f0b232","icon":"👑","permissions":["channels.view","members.view","messages.send","voice.join","channels.manage","roles.manage","permissions.manage","members.manage","settings.manage","invites.manage","moderation.kick","moderation.ban","moderation.bans.view","moderation.unban","logs.activity.view","customization.manage"]},{"id":"official-everyone","name":"@everyone","color":"#aeb2bf","permissions":["channels.view","members.view","messages.send","voice.join"]}]}',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);

INSERT OR IGNORE INTO community_members (
  community_id, firebase_uid, display_name, username, role_ids_json, joined_at
)
VALUES (
  'novacord-official',
  '60Px00unZucT52b2DDAONEsqNj32',
  'NovaCord',
  'novacord',
  '["official-owner"]',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);

INSERT INTO community_invites (
  code, community_id, created_by_uid, expires_at, max_uses, uses, revoked, created_at
)
SELECT
  upper(hex(randomblob(8))),
  'novacord-official',
  '60Px00unZucT52b2DDAONEsqNj32',
  '9999-12-31T23:59:59.999Z',
  100000,
  0,
  0,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE NOT EXISTS (
  SELECT 1 FROM community_invites
  WHERE community_id = 'novacord-official' AND revoked = 0
);
