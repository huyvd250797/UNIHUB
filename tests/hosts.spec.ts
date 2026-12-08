import {test,expect} from '@playwright/test';
test.use({baseURL:'http://127.0.0.1:3120'});
test('host policy is managed inside the app, persists and stays scoped to a school',async({page,browser})=>{
 await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill('admin@fixture.example');await page.getByLabel('Mật khẩu',{exact:true}).fill('Fixture-password-123!');await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();await expect(page.getByRole('heading',{name:'Một cổng kết nối. Nhiều đơn vị.'})).toBeVisible();
 await page.goto('/epu/sources');
 const panel=page.locator('.host-policy');await expect(panel.getByRole('heading',{name:'Host được phép',exact:true})).toBeVisible();
 await panel.getByLabel('Hostname / IP *',{exact:true}).fill('10.0.0.20');await panel.getByLabel('Truy cập mạng nội bộ',{exact:true}).selectOption('true');await panel.getByRole('button',{name:'Cho phép host',exact:true}).click();await expect(panel.locator('tbody')).toContainText('10.0.0.20');
 await page.reload();await expect(page.locator('.host-policy tbody')).toContainText('10.0.0.20');
 await page.goto('/dntu/sources');await expect(page.locator('.host-policy')).toBeVisible();await expect(page.locator('.host-policy tbody')).not.toContainText('10.0.0.20');
 const other=await browser.newContext({baseURL:'http://127.0.0.1:3120'});const manager=await other.newPage();
 try {
 await manager.goto('/login');await manager.getByLabel('Email',{exact:true}).fill('manager@fixture.example');await manager.getByLabel('Mật khẩu',{exact:true}).fill('Fixture-password-123!');await manager.getByRole('button',{name:'Đăng nhập',exact:true}).click();await expect(manager.getByRole('heading',{name:'Một cổng kết nối. Nhiều đơn vị.'})).toBeVisible();
 await manager.goto('/epu/sources');await expect(manager.locator('.host-policy tbody')).toContainText('10.0.0.20');await expect(manager.getByRole('button',{name:'Cho phép host',exact:true})).toHaveCount(0);
 const status=await manager.evaluate(async()=>{return (await fetch('/api/institutions/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/hosts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'db',hostname:'unapproved.example'})})).status;});expect(status).toBe(403);
 } finally {await other.close();}
 await page.goto('/epu/sources');await page.screenshot({path:'/tmp/unihub-hosts-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await expect(page.locator('.host-policy')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();await page.screenshot({path:'/tmp/unihub-hosts-mobile.png',fullPage:true,animations:'disabled'});await page.getByRole('button',{name:'Thu hồi db 10.0.0.20',exact:true}).click();await expect(page.locator('.host-policy tbody')).not.toContainText('10.0.0.20');
});
