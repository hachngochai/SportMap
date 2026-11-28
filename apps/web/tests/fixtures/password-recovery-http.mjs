import assert from "node:assert/strict";

export async function checkPasswordRecovery({request,submit,formFields,email,code,faults,authStats}) {
  const path="/forgot-password?next=%2F%2Foutside.example";
  const page=await request(path);
  assert.match(page.headers.get("cache-control"),/no-store/);
  assert.match(page.headers.get("content-security-policy"),/script-src.*nonce-/);
  const fields=formFields(await page.text());fields.set("email",email);
  const start=authStats.recoveryRequests;
  const crossOrigin=await submit(path,fields,{origin:"https://outside.example"});
  assert.equal(authStats.recoveryRequests,start);assert.ok(!crossOrigin.headers.has("set-cookie"));
  for (const status of [429,503]) {
    faults.recoveryStatus=status;
    const failed=await submit(path,fields);
    assert.ok(!failed.headers.has("set-cookie"));
    assert.ok((await failed.text()).includes(status===429?"Bạn đã thử nhiều lần.":"Chưa kết nối được dịch vụ xác thực."));
  }
  delete faults.recoveryStatus;
  fields.set("email","unknown@example.test");
  const unknown=await submit(path,fields);
  assert.equal(formFields(await unknown.text()).get("operation"),"reset");
  fields.set("email",email);
  const sent=await submit(path,fields);
  assert.ok(!sent.headers.has("set-cookie"));
  const reset=formFields(await sent.text());
  assert.equal(reset.get("operation"),"reset");
  assert.equal(reset.get("next"),"/my-games");
  const newPassword="First recovery password 2026!";
  reset.set("password",newPassword);reset.set("confirm_password",newPassword);reset.set("token",code);
  const verifies=authStats.recoveryVerifications;
  reset.set("password","short");
  const weak=await submit(path,reset);
  assert.ok((await weak.text()).includes("Mật khẩu cần từ 10 đến 128 ký tự"));
  assert.equal(authStats.recoveryVerifications,verifies);
  reset.set("password",newPassword);reset.set("confirm_password","Mismatch password");
  const mismatch=await submit(path,reset);
  assert.ok((await mismatch.text()).includes("Hai mật khẩu chưa trùng nhau."));
  assert.equal(authStats.recoveryVerifications,verifies);
  reset.set("confirm_password",newPassword);
  const forbidden=await submit(path,reset,{origin:"https://outside.example"});
  assert.ok(!forbidden.headers.has("set-cookie"));assert.equal(authStats.recoveryVerifications,verifies);
  for (const token of ["not-six-digits","000000","135790"]) {
    reset.set("token",token);
    const invalid=await submit(path,reset);
    assert.ok((await invalid.text()).includes("Mã không đúng hoặc đã hết hạn."));
    assert.ok(!invalid.headers.has("set-cookie"));assert.equal(authStats.passwordUpdates,0);
  }
  reset.set("token",code);faults.recoveryExpired=true;
  const expired=await submit(path,reset);
  assert.ok((await expired.text()).includes("Mã không đúng hoặc đã hết hạn."));
  assert.ok(!expired.headers.has("set-cookie"));delete faults.recoveryExpired;
  faults.passwordUpdate=true;
  const failedUpdate=await submit(path,reset);
  assert.ok((await failedUpdate.text()).includes("Mã đã được xác minh nhưng chưa lưu được mật khẩu."));
  assert.ok(!failedUpdate.headers.has("set-cookie"));assert.equal(authStats.passwordUpdates,0);
  delete faults.passwordUpdate;
  const replay=await submit(path,reset);
  assert.ok((await replay.text()).includes("Mã không đúng hoặc đã hết hạn."));
  assert.ok(!replay.headers.has("set-cookie"));
  await submit(path,fields);
  const updated=await submit(path,reset);
  assert.equal(updated.status,303);
  assert.equal(updated.headers.get("location"),"/login?password=updated&next=%2Fmy-games");
  assert.ok(!updated.headers.has("set-cookie"),"Recovery must never persist its privileged session in browser cookies");
  assert.equal(authStats.passwordUpdates,1);assert.equal(authStats.globalSignouts,1);
  const reused=await submit(path,reset);
  assert.ok(!reused.headers.has("set-cookie"));assert.equal(authStats.passwordUpdates,1);
  const login=formFields(await (await request("/login")).text());
  login.set("email",email);login.set("password",newPassword);
  const signedIn=await submit("/login",login);
  assert.equal(signedIn.status,303);assert.equal(signedIn.headers.get("location"),"/my-games");
  assert.ok(signedIn.headers.has("set-cookie"));
  console.log("Password recovery HTTP passed: origin, enumeration, rate/provider errors, validation before OTP, wrong/expired/reused code, update failure, first password, isolated recovery session, password login");
  return newPassword;
}
