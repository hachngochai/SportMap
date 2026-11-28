// A disposable loopback review server. Never reads a hosted database/Auth URL.
Object.assign(process.env,{SPORTMAP_AA_UI:'1',SPORTMAP_V2_UI:'1',SPORTMAP_V3_UI:'1',SPORTMAP_V3_REVIEW:'1'});
await import('../tests/auth-http.test.mjs');
