// Test-only production HTTP integration using the isolated local Supabase contract fixture.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {defaultSource} from '../lib/portal';
async function main(){
const origin='http://127.0.0.1:3120',epu='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',dntu='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const server=spawn(process.execPath,['--import','tsx','scripts/qa-live-server.ts'],{stdio:['ignore','pipe','pipe']});
let output='';server.stdout.on('data',b=>output+=String(b));server.stderr.on('data',b=>output+=String(b));
async function request(path:string,cookie='',method='GET',data?:unknown){const response=await fetch(origin+path,{method,headers:{Origin:origin,Cookie:cookie,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});return {status:response.status,data:await response.json(),response};}
async function login(email:string){const result=await request('/api/auth/login','','POST',{email,password:'Fixture-password-123!'});assert.equal(result.status,200);return result.response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');}
try {
 let ready=false;for(let i=0;i<120;i++){try{const r=await fetch(origin+'/login');if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(ready,output.slice(-3000));
 const admin=await login('admin@fixture.example'),manager=await login('manager@fixture.example'),viewer=await login('viewer@fixture.example');
 const path=`/api/institutions/${epu}/hosts`,rule={kind:'api',hostname:'127.0.0.1',allow_private:true};
 assert.equal((await request(path)).status,401);
 assert.equal((await request(path,viewer)).status,403);
 assert.equal((await request(path,manager,'POST',rule)).status,403);
 assert.equal((await request(`/api/institutions/${dntu}/hosts`,manager)).status,403);
 const source=defaultSource();source.config.baseUrl='http://127.0.0.1:3133';source.config.endpoint='/school/epu/students';source.config.authType='bearer';source.secret={token:'epu-fixture-token'};
 const saved=await request(`/api/institutions/${epu}/sources`,admin,'POST',source);assert.equal(saved.status,200);
 const testPath=`/api/institutions/${epu}/sources/${saved.data.id}/test`;
 assert.equal((await request(testPath,admin,'POST',{})).status,200);
 assert.equal((await request(path,admin,'DELETE',rule)).status,200);
 const blocked=await request(testPath,admin,'POST',{});assert.equal(blocked.status,400);assert.match(blocked.data.error,/chưa được cho phép/);
 assert.equal((await request(path,admin,'POST',rule)).status,200);
 assert.equal((await request(testPath,admin,'POST',{})).status,200);
 assert.equal((await request(`/api/institutions/${epu}/students`,admin)).data.students.length,27);
 const dbRule={kind:'db',hostname:'db.school.example',allow_private:false};assert.equal((await request(path,admin,'POST',dbRule)).status,200);
 assert.ok((await request(path,admin)).data.hosts.some((r:any)=>r.hostname===dbRule.hostname));
 assert.ok(!(await request(`/api/institutions/${dntu}/hosts`,admin)).data.hosts.some((r:any)=>r.hostname===dbRule.hostname));
 console.log('PASS HTTP: cookie auth, global-only changes, tenant scope, source read, immediate revoke/re-enable, saved database hostname.');
}finally{server.kill('SIGTERM');}

}
main().catch(error=>{console.error(error);process.exitCode=1;});
