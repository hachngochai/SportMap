-- Optional per-sport choice. Existing kèo and the create-game RPC remain compatible.
update sportmap.sports
set game_fields = game_fields || '[
  {
    "id": "solo-recruitment",
    "label": {"vi": "Đội nhận người đi lẻ", "en": "Solo players welcome"},
    "options": [
      {"id": "open", "label": {"vi": "Đang tuyển người đi lẻ", "en": "Recruiting solo players"}}
    ]
  }
]'::jsonb
where id in ('football', 'basketball')
  and not game_fields @> '[{"id":"solo-recruitment"}]'::jsonb;
