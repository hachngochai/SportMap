import {chromium,webkit,expect} from "@playwright/test";

export async function checkPasswordAuthUI({origin,email,code}) {
  for (const engine of [chromium,webkit]) {
    const browser=await engine.launch();
    try {
      for (const width of [320,390,1280]) {
        const context=await browser.newContext({baseURL:origin,viewport:{width,height:800},reducedMotion:"reduce"});
        const page=await context.newPage();
        const destination="/my-games#action-heading";
        await page.goto("/register?next="+encodeURIComponent(destination));
        await expect(page.locator('main h1')).toHaveText('Đăng ký tài khoản');
        await expect(page.locator('input[name="confirm_password"]')).toBeVisible();
        await fits();
        await page.goto("/login?next="+encodeURIComponent(destination));
        await page.locator('input[name="email"]').fill(email);
        const password=page.locator('input[name="password"]');
        await password.fill("An incorrect test password");
        await page.getByRole("button",{name:"Hiện mật khẩu: Mật khẩu",exact:true}).click();
        await expect(password).toHaveAttribute("type","text");
        await page.getByRole("button",{name:"Ẩn mật khẩu: Mật khẩu",exact:true}).click();
        await expect(password).toHaveAttribute("type","password");
        await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
        await expect(page.getByRole("status")).toContainText("Email hoặc mật khẩu chưa đúng.");
        await expect(page.locator('input[name="email"]')).toHaveValue(email);
        await fits();
        await page.getByRole("link",{name:"Quên mật khẩu",exact:true}).click();
        await expect(page.locator("main h1")).toHaveText("Quên mật khẩu");
        await expect(page.locator('input[name="next"]')).toHaveValue(destination);
        await page.locator('input[name="email"]').fill(email);
        await page.getByRole("button",{name:"Gửi mã xác minh",exact:true}).click();
        await expect(page.locator('input[name="token"]')).toBeVisible();
        await fits();
        // A full reset link must leave the code step and allow a new address.
        await page.getByRole("link",{name:"Đổi email hoặc xin mã mới",exact:true}).click();
        await expect(page.locator('input[name="token"]')).toHaveCount(0);
        await expect(page.locator('input[name="email"]')).toBeEditable();
        await page.locator('input[name="email"]').fill(email);
        await page.getByRole("button",{name:"Gửi mã xác minh",exact:true}).click();
        const newPassword=`New UI recovery password ${engine.name()} ${width}!`;
        await page.locator('input[name="token"]').fill("000000");
        await page.locator('input[name="password"]').fill(newPassword);
        await page.locator('input[name="confirm_password"]').fill(newPassword);
        await page.getByRole("button",{name:"Lưu mật khẩu mới",exact:true}).click();
        await expect(page.getByRole("status")).toContainText("Mã không đúng hoặc đã hết hạn.");
        expect((await context.cookies()).some(cookie=>cookie.name.startsWith("sportmap-auth"))).toBe(false);
        await page.locator('input[name="token"]').fill(code);
        await page.locator('input[name="password"]').fill(newPassword);
        await page.locator('input[name="confirm_password"]').fill(newPassword);
        await page.getByRole("button",{name:"Lưu mật khẩu mới",exact:true}).click();
        await expect(page).toHaveURL("/login?password=updated&next="+encodeURIComponent(destination));
        await expect(page.getByRole("status")).toContainText("Đã lưu mật khẩu mới.");
        expect((await context.cookies()).some(cookie=>cookie.name.startsWith("sportmap-auth"))).toBe(false);
        await page.locator('input[name="email"]').fill(email);
        await page.locator('input[name="password"]').fill(newPassword);
        await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
        await expect(page).toHaveURL(destination);
        await page.goto("/account");
        await expect(page.getByText(email,{exact:true}).first()).toBeVisible();
        await context.close();
        console.log(`Password auth UI passed: ${engine.name()} ${width}px; toggle, wrong login, recovery/resend, wrong OTP, reset, exact destination, account`);
        async function fits() {
          expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
          const inputs=page.locator('main input:not([type="hidden"]), main button');
          for (let i=0;i<await inputs.count();i++) {
            const rect=await inputs.nth(i).boundingBox();
            expect(rect.width).toBeGreaterThanOrEqual(44);expect(rect.height).toBeGreaterThanOrEqual(44);
          }
        }
      }
    } finally {await browser.close();}
  }
}
