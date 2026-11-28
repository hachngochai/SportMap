import { chromium, webkit, devices, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { directChatVi as copy } from "../../src/i18n/direct-chat-vi.ts";
import { playersVi } from "../../src/i18n/players-vi.ts";
import { playCell } from "../../src/modules/players/play-area.ts";
import {browserSessionCookies} from "./browser-session.mjs";

export async function checkDirectChat({origin,db,gameId,playerId,hostId,playerCookie,hostCookie}) {
  const synthetic=Array.from({length:3},()=>randomUUID());
  const chats=[];
  const cell=playCell({lng:106.711,lat:10.791});
  const existing=(await db.query('select user_id from sportmap.player_profiles where user_id=$1',[playerId])).rows;
  expect(existing).toHaveLength(0);
  try {
    for(const id of synthetic)await db.query('insert into auth.users(id) values($1)',[id]);
    for(const id of [playerId,...synthetic]) {
      await db.query("insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_cell,display_name) values($1,'ho-chi-minh-city',true,true,$2,'Bạn thử trò chuyện')",[id,cell]);
      await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'badminton')",[id]);
    }
    for(const [engine,device] of [[chromium,'Desktop Chrome'],[chromium,'Pixel 7'],[webkit,'iPhone 13']]) {
      const browser=await engine.launch();
      try {
        const context=async cookie=> {
          const result=await browser.newContext({...devices[device],baseURL:origin});
          await result.addCookies(browserSessionCookies(cookie,origin));
          return result;
        };
        const player=await (await context(playerCookie)).newPage();
        const host=await (await context(hostCookie)).newPage();
        await player.goto('/games/'+gameId);
        await expect(player.getByRole('link',{name:'Chat kèo',exact:true})).toHaveCount(0);
        await player.getByRole('link',{name:copy.contactHost,exact:true}).click();
        await player.getByRole('button',{name:copy.contactHost,exact:true}).click();
        await expect(player).toHaveURL(/\/players\/chat\/[a-f0-9-]{36}$/);
        const chat=new URL(player.url()).pathname.split('/').at(-1);chats.push(chat);
        await player.getByRole('textbox',{name:'Tin nhắn',exact:true}).fill('Cho mình hỏi buổi này có phù hợp người mới không?');
        await player.getByRole('button',{name:'Gửi',exact:true}).evaluate(button=>{button.click();button.click();});
        await expect(player.getByText(copy.waiting,{exact:true})).toBeVisible();
        await expect(player.getByRole('textbox',{name:'Tin nhắn',exact:true})).toHaveCount(0);
        expect((await db.query('select count(*)::int as n from sportmap.player_messages where invite_id=$1',[chat])).rows[0].n).toBe(1);
        await host.goto('/notifications');
        await host.locator(`a[href="/players/chat/${chat}?from=inbox"]`).click();
        await expect(host.locator('ol > li > p').filter({hasText:'Cho mình hỏi buổi này có phù hợp người mới không?'})).toBeVisible();
        await host.getByRole('button',{name:copy.accept,exact:true}).click();
        await host.getByRole('textbox',{name:'Tin nhắn',exact:true}).fill('Có nhé, mình sẽ hướng dẫn bạn tại sân.');
        await host.getByRole('button',{name:'Gửi',exact:true}).click();
        await player.bringToFront();
        await expect(player.locator('ol > li > p').filter({hasText:'Có nhé, mình sẽ hướng dẫn bạn tại sân.'})).toBeVisible({timeout:15000});
        await expect(player.getByRole('textbox',{name:'Tin nhắn',exact:true})).toBeVisible();
        expect((await db.query('select count(*)::int as n from sportmap.participations where game_id=$1 and player_id=$2',[gameId,playerId])).rows[0].n).toBe(0);
        await host.locator('summary').filter({hasText:playersVi.block}).click();
        await host.locator('input[name="confirm"]').check();
        await host.getByRole('button',{name:playersVi.block,exact:true}).click();
        await expect(host).toHaveURL('/notifications');
        await player.goto('/games/'+gameId+'/contact');
        await player.getByRole('button',{name:copy.contactHost,exact:true}).click();
        await expect(player.getByRole('alert').filter({hasText:copy.failed})).toBeVisible();

        await player.goto('/players');
        await expect(player.getByRole('combobox',{name:playersVi.sport,exact:true})).toHaveValue('badminton');
        await player.getByRole('button',{name:playersVi.search,exact:true}).click();
        await expect(player.getByRole('button',{name:copy.contactPlayer,exact:true}).first()).toBeVisible();
        await player.getByRole('button',{name:copy.contactPlayer,exact:true}).first().click();
        await expect(player).toHaveURL(/\/players\/chat\/[a-f0-9-]{36}$/);
        const foundChat=new URL(player.url()).pathname.split('/').at(-1);chats.push(foundChat);
        await expect(player.getByText(copy.firstMessage,{exact:true})).toBeVisible();
        await player.getByRole('textbox',{name:'Tin nhắn',exact:true}).fill('Chào bạn, mình muốn rủ chơi cuối tuần.');
        await player.getByRole('button',{name:'Gửi',exact:true}).click();
        await expect(player.getByText(copy.waiting,{exact:true})).toBeVisible();
        await expect.poll(()=>player.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        console.log('Direct contact browser passed: '+device+'; host before joining, one opener, consent/reply, automatic refresh, block and Finder');
      } finally {
        await browser.close();
        for(const id of chats.splice(0)) {
          await db.query("delete from sportmap.user_notifications where target_path=$1",['/players/chat/'+id]);
          await db.query('delete from sportmap.player_invites where id=$1',[id]);
        }
      }
    }
  } finally {
    for(const id of synthetic)await db.query('delete from auth.users where id=$1',[id]);
    await db.query('delete from sportmap.player_profiles where user_id=$1',[playerId]);
  }
}
