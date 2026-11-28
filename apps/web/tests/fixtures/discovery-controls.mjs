import {expect} from '@playwright/test';
import {discoveryV2Vi as copy} from '../../src/i18n/discovery-v2-vi.ts';
import {uxV3Vi} from '../../src/i18n/ux-v3-vi.ts';
export function areaControls(page){
 const desktop=page.viewportSize().width>=1024;
 const opener=page.locator('.discovery-toolbar').getByRole('button',{name:uxV3Vi.floatingMap,exact:true});
 const panel=desktop?page.locator('aside.discovery-map-panel'):page.getByRole('dialog',{name:copy.areaTitle,exact:true});
 return {desktop,opener,panel,
  async open(){if(!await panel.isVisible())await opener.click();await expect(panel).toBeVisible();},
  async close(){await panel.getByRole('button',{name:copy.closeMap,exact:true}).click();await expect(panel).toHaveCount(0);},
  async cancel(){if(desktop){const cancel=panel.getByRole('button',{name:'Hủy',exact:true});if(await cancel.count())await cancel.click();await this.close();}else await panel.getByRole('button',{name:'Hủy',exact:true}).click();},
  async apply(){await panel.getByRole('button',{name:copy.applyArea,exact:true}).click();if(desktop)await this.close();},
 };
}
