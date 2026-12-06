import pg from 'pg';
import {readFileSync} from 'node:fs';
const {Pool}=pg;
let pool,setup;
export function postgresQuery(s){
 const ignore=/^INSERT OR IGNORE INTO /i.test(s);
 let i=0;let q=s.replace(/^INSERT OR IGNORE INTO /i,'INSERT INTO ').replace(/\?/g,()=>'$'+(++i));
 if(ignore)q+=' ON CONFLICT DO NOTHING';
 return q.replace('SET count=count+1','SET count=limits.count+1');
}
export async function persistentBindings(){
 if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL to a PostgreSQL connection string.');
 if(!pool)pool=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:10000});
 if(!setup)setup=(async()=>{const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(28499101)');await c.query(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));await c.query('COMMIT');}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}})().catch(e=>{setup=null;throw e;});
 await setup;
 const DB={prepare(q){return{bind(...args){const query=()=>pool.query(postgresQuery(q),args);return {async first(){return (await query()).rows[0]||null;},async run(){return {meta:{changes:(await query()).rowCount}};}};}};}};
 const BUCKET={async put(key,bytes){await pool.query('INSERT INTO private_files (key,bytes) VALUES ($1,$2) ON CONFLICT(key) DO UPDATE SET bytes=excluded.bytes',[key,Buffer.from(bytes)]);},async get(key){const row=(await pool.query('SELECT bytes FROM private_files WHERE key=$1',[key])).rows[0];if(!row)return null;const data=Uint8Array.from(row.bytes);return {body:data,arrayBuffer:async()=>data.buffer};},async delete(key){await pool.query('DELETE FROM private_files WHERE key=$1',[key]);}};
 return {DB,BUCKET};
}
