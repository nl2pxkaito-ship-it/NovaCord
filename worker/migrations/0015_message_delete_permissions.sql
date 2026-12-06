UPDATE communities
SET community_json = replace(
  community_json,
  '"messages.send","voice.join"',
  '"messages.send","messages.delete_own","voice.join"'
)
WHERE id = 'novacord-support';
