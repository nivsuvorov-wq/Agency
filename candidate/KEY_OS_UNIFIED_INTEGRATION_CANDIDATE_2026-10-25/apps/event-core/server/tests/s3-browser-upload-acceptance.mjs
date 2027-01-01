import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { createSigV4AttachmentStorage } from '../src/s3-sigv4-attachment-storage.mjs';

const endpoint=process.env.KEY_ATTACHMENT_S3_ENDPOINT||'http://127.0.0.1:8333';
const bucket=process.env.KEY_ATTACHMENT_S3_BUCKET||'key-os-browser-acceptance';
const region=process.env.KEY_ATTACHMENT_S3_REGION||'us-east-1';
const accessKeyId=process.env.KEY_ATTACHMENT_S3_ACCESS_KEY_ID;
const secretAccessKey=process.env.KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY;
const storage=createSigV4AttachmentStorage({endpoint,bucket,region,accessKeyId,secretAccessKey});
const sha=value=>createHash('sha256').update(value).digest('hex');
const hmac=(key,value)=>createHmac('sha256',key).update(value).digest();
function signingKey(secret,date,regionName){
 const dateKey=hmac('AWS4'+secret,date),regionKey=hmac(dateKey,regionName),serviceKey=hmac(regionKey,'s3');
 return hmac(serviceKey,'aws4_request');
}
function canonicalQuery(params){
 return [...params.entries()].map(([key,value])=>[encodeURIComponent(key),encodeURIComponent(value)])
  .sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]))
  .map(([key,value])=>key+'='+value).join('&');
}
async function signedBucketRequest(method,subresource='',body=''){
 const url=new URL('/'+encodeURIComponent(bucket),endpoint);
 if(subresource)url.searchParams.set(subresource,'');
 const amz=new Date().toISOString().replace(/[:-]|\.\d{3}/g,''),date=amz.slice(0,8);
 const payloadHash=sha(Buffer.from(body)),scope=date+'/'+region+'/s3/aws4_request';
 const canonicalHeaders='host:'+url.host+'\n'+'x-amz-content-sha256:'+payloadHash+'\n'+'x-amz-date:'+amz+'\n';
 const signedHeaders='host;x-amz-content-sha256;x-amz-date';
 const canonicalRequest=[method,url.pathname,canonicalQuery(url.searchParams),canonicalHeaders,signedHeaders,payloadHash].join('\n');
 const stringToSign=['AWS4-HMAC-SHA256',amz,scope,sha(canonicalRequest)].join('\n');
 const signature=createHmac('sha256',signingKey(secretAccessKey,date,region)).update(stringToSign).digest('hex');
 return fetch(url,{method,headers:{
  'x-amz-content-sha256':payloadHash,'x-amz-date':amz,
  Authorization:'AWS4-HMAC-SHA256 Credential='+accessKeyId+'/'+scope+', SignedHeaders='+signedHeaders+', Signature='+signature,
  ...(body?{'content-type':'application/xml'}:{})
 },...(body?{body}:{})});
}
async function listen(port){
 const server=createServer((_request,response)=>{
  response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  response.end('<!doctype html><title>KEY OS browser upload acceptance</title>');
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 return server;
}
async function browserPut(page,url,bytes){
 return page.evaluate(async ({url,bytes})=>{
  const file=new File([new Uint8Array(bytes)],'evidence.txt',{type:'text/plain'});
  const response=await fetch(url,{method:'PUT',headers:{'content-type':'text/plain'},body:file,mode:'cors',credentials:'omit',cache:'no-store'});
  return {status:response.status,ok:response.ok};
 },{url,bytes:Array.from(bytes)});
}

test('real Chromium uploads to private SeaweedFS with exact-origin CORS and signed Content-Length enforcement',async t=>{
 assert.ok(accessKeyId&&secretAccessKey,'isolated S3 credentials are required');
 const bucketResponse=await signedBucketRequest('PUT');
 assert.ok(bucketResponse.ok||bucketResponse.status===409,'SeaweedFS bucket setup failed: '+bucketResponse.status+' '+(await bucketResponse.text()).slice(0,300));
 const corsXml='<CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><CORSRule><ID>key-os-browser-acceptance</ID><AllowedOrigin>http://127.0.0.1:4173</AllowedOrigin><AllowedMethod>PUT</AllowedMethod><AllowedHeader>Content-Type</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>600</MaxAgeSeconds></CORSRule></CORSConfiguration>';
 const corsResponse=await signedBucketRequest('PUT','cors',corsXml);
 assert.equal(corsResponse.status,200,'bucket CORS policy must be accepted: '+corsResponse.status+' '+(await corsResponse.text()).slice(0,300));
 const allowedOrigin=await listen(4173),deniedOrigin=await listen(4174);
 let browser;
 t.after(async()=>{if(browser)await browser.close();await Promise.all([allowedOrigin,deniedOrigin].map(server=>new Promise(resolve=>server.close(resolve))));});
 browser=await chromium.launch({headless:true});
 const attachmentId=randomUUID(),deniedAttachmentId=randomUUID();
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:4173/');
 const payload=Buffer.from('KOS browser upload verifies exact bytes '+randomUUID());
 const intent=await storage.createUploadUrl({attachmentId,contentType:'text/plain',contentLength:payload.length});
 const uploaded=await browserPut(page,intent.url,payload);
 assert.deepEqual(uploaded,{status:200,ok:true},'Chromium must pass the real cross-origin preflight and signed PUT');
 const head=await storage.headObject({storageKey:intent.storageKey});
 assert.equal(head.ContentLength,payload.length);
 const blobKey=intent.storageKey.replace('/quarantine','/blob');
 await storage.promoteObject({sourceKey:intent.storageKey,destinationKey:blobKey,sourceETag:head.ETag});
 const downloaded=await storage.createDownloadUrl({attachmentId});
 const read=await fetch(downloaded.url);
 assert.equal(read.status,200);
 assert.equal(sha(Buffer.from(await read.arrayBuffer())),sha(payload));
 await storage.deleteObject({storageKey:blobKey});
 await storage.deleteObject({storageKey:intent.storageKey});

 const wrongPayload=Buffer.from('browser byte limit');
 const wrongIntent=await storage.createUploadUrl({attachmentId:deniedAttachmentId,contentType:'text/plain',contentLength:wrongPayload.length-1});
 const rejected=await browserPut(page,wrongIntent.url,wrongPayload);
 assert.notEqual(rejected.status,200,'S3 must reject a body whose actual Content-Length differs from the signed upload intent');

 const deniedPage=await browser.newPage();
 await deniedPage.goto('http://127.0.0.1:4174/');
 const deniedId=randomUUID(),deniedBytes=Buffer.from('origin denied');
 const deniedIntent=await storage.createUploadUrl({attachmentId:deniedId,contentType:'text/plain',contentLength:deniedBytes.length});
 await assert.rejects(browserPut(deniedPage,deniedIntent.url,deniedBytes),/Failed to fetch|NetworkError|TypeError/i,
  'a different browser origin must not receive object-store CORS permission');
});
