import assert from 'node:assert/strict';
export async function checkSignup({request,submit,formFields,email,stats,faults}) {
  const path='/register?next=%2F%2Foutside.example';
  const page=await request(path);assert.equal(page.status,200);
  assert.match(page.headers.get('cache-control'),/no-store/);
  assert.match(page.headers.get('content-security-policy'),/nonce-/);
  const form=formFields(await page.text());form.set('operation','signup');form.set('email',email);
  const password='New signup password 2026!';form.set('password',password);form.set('confirm_password',password);
  await submit(path,form,{origin:'https://outside.example'});assert.equal(stats.created,0);
  form.set('confirm_password','does not match');
  assert.ok((await (await submit(path,form)).text()).includes('Hai mật khẩu chưa trùng nhau.'));assert.equal(stats.created,0);
  form.set('confirm_password',password);
  for(const status of [429,503]){faults.signupStatus=status;assert.ok(!(await submit(path,form)).headers.has('set-cookie'));}
  delete faults.signupStatus;
  const sent=await submit(path,form);assert.ok(!sent.headers.has('set-cookie'));
  const html=await sent.text();assert.ok(html.includes('Kiểm tra email để lấy mã xác minh.'));assert.ok(!html.includes(password));
  const verify=formFields(html);verify.set('operation','verify');verify.set('token','000000');
  const login=formFields(await (await request('/login')).text());login.set('email',email);login.set('password',password);
  assert.ok(!(await submit('/login',login)).headers.has('set-cookie'),'Unconfirmed accounts must not log in');
  const wrong=await submit(path,verify);assert.ok((await wrong.text()).includes('Mã không đúng hoặc đã hết hạn.'));assert.ok(!wrong.headers.has('set-cookie'));
  verify.set('operation','resend');await submit(path,verify);assert.equal(stats.resends,1);
  verify.set('operation','verify');verify.set('token','864209');
  const confirmed=await submit(path,verify);assert.equal(confirmed.status,303);assert.equal(confirmed.headers.get('location'),'/login?registered=1&next=%2Fmy-games');assert.ok(!confirmed.headers.has('set-cookie'));assert.equal(stats.verified,1);
  assert.ok((await (await submit(path,verify)).text()).includes('Mã không đúng hoặc đã hết hạn.'));
  const signedIn=await submit('/login',login);assert.equal(signedIn.status,303);assert.ok(signedIn.headers.has('set-cookie'));
  console.log('Signup HTTP passed: validation, origin, rate/provider errors, no secrets, unconfirmed login denied, wrong/reused OTP, resend, confirmation, password login, safe destination');
}
