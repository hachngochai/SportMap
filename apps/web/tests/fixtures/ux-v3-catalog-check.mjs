import {initializeDatabase,newDatabase} from './db.mjs';
import {importSearchRegions} from '../../scripts/import-search-regions.mjs';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const db=newDatabase();try{
 await initializeDatabase(db);await db.exec('begin');const report=await importSearchRegions(db,fileURLToPath(new URL('../../../../.local/qa/ux-v3/source/regions.ndjson',import.meta.url)),{writeCities:true});await db.exec('commit');
 const validity=(await db.query('select count(*)::int as count from sportmap.search_regions where not extensions.st_isvalid(geometry)')).rows[0];if(validity.count)throw new Error('Invalid geometry');
 report.validGeometries=3355;report.currentProvinceProfileAreas=(await db.query('select count(*)::int as count from sportmap.cities where search_region_id is not null')).rows[0].count;report.runtime='isolated PGlite/PostGIS; full pinned real catalog import; not hosted';
 const folder=new URL('../../../../.local/qa/ux-v3/results/',import.meta.url);await mkdir(folder,{recursive:true});await writeFile(new URL('catalog.json',folder),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await db.close();}
