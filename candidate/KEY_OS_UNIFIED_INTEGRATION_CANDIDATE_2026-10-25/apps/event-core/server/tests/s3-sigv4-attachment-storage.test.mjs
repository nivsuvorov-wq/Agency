import test from 'node:test';
import assert from 'node:assert/strict';
import { createSigV4AttachmentStorage } from '../src/s3-sigv4-attachment-storage.mjs';

const attachmentId='a8b0d1e2-1234-4234-9234-123456789abc';
const base={endpoint:'http://127.0.0.1:9000',bucket:'private-test',region:'us-east-1',accessKeyId:'test-access-key',secretAccessKey:'test-secret-key',now:()=>Date.UTC(2027,0,1,12,0,0)};

test('presigned upload and download URLs are short-lived, scoped to private object keys and credential-safe',async()=>{
 const storage=createSigV4AttachmentStorage(base);
 const upload=await storage.createUploadUrl({attachmentId,contentType:'application/pdf',contentLength:1234});
 const u=new URL(upload.url);
 assert.equal(u.pathname,'/private-test/key-os/private/attachments/'+attachmentId+'/quarantine');
 assert.equal(u.searchParams.get('X-Amz-Expires'),'120');
 assert.equal(u.searchParams.get('X-Amz-SignedHeaders'),'content-length;content-type;host');
 const oversized=await storage.createUploadUrl({attachmentId,contentType:'application/pdf',contentLength:1235});
 assert.notEqual(new URL(oversized.url).searchParams.get('X-Amz-Signature'),u.searchParams.get('X-Amz-Signature'),'the presigned PUT signature must bind the exact declared content length');
 assert.ok(/^[0-9a-f]{64}$/.test(u.searchParams.get('X-Amz-Signature')));
 assert.equal(u.toString().includes(base.secretAccessKey),false);
 assert.deepEqual(upload.headers,{'content-type':'application/pdf'});
 const download=await storage.createDownloadUrl({attachmentId});
 const d=new URL(download.url);
 assert.equal(d.pathname,'/private-test/key-os/private/attachments/'+attachmentId+'/blob');
 assert.equal(d.searchParams.get('X-Amz-SignedHeaders'),'host');
 assert.equal(download.expiresIn,120);
});

test('S3 object operations sign requests and constrain scan, promotion and deletion to the attachment prefix',async()=>{
 const calls=[];
 const fetchImpl=async(url,options)=>{
  calls.push({url:String(url),...options});
  if(options.method==='HEAD')return new Response(null,{status:200,headers:{'content-length':'3','etag':'"source-etag"'}});
  if(options.method==='GET')return new Response('abc',{status:200,headers:{'content-length':'3','etag':'"source-etag"'}});
  return new Response('',{status:200});
 };
 const storage=createSigV4AttachmentStorage({...base,fetchImpl});
 const key='key-os/private/attachments/'+attachmentId+'/quarantine';
 const head=await storage.headObject({storageKey:key});
 assert.equal(head.ContentLength,3);
 assert.equal(head.ETag,'"source-etag"');
 const object=await storage.readObject({storageKey:key});
 assert.equal(object.contentLength,3);
 assert.equal(object.eTag,'"source-etag"');
 let bytes='';
 for await(const chunk of object.body)bytes+=chunk.toString();
 assert.equal(bytes,'abc');
 await storage.promoteObject({sourceKey:key,destinationKey:'key-os/private/attachments/'+attachmentId+'/blob',sourceETag:'"source-etag"'});
 await storage.deleteObject({storageKey:'key-os/private/attachments/'+attachmentId+'/blob'});
 assert.deepEqual(calls.map(x=>x.method),['HEAD','GET','PUT','DELETE']);
 for(const call of calls)assert.match(call.headers.Authorization,/AWS4-HMAC-SHA256 Credential=test-access-key/);
 assert.equal(calls[2].headers['x-amz-copy-source'],'/private-test/'+key);
});

test('S3 adapter fails closed on invalid storage keys, TTLs and unavailable object service',async()=>{
 const storage=createSigV4AttachmentStorage(base);
 await assert.rejects(storage.headObject({storageKey:'../../private'}),/invalid_storage_key/);
 await assert.rejects(storage.createDownloadUrl({attachmentId,expiresIn:301}),/invalid_signed_url_ttl/);
 const unavailable=createSigV4AttachmentStorage({...base,fetchImpl:async()=>new Response('',{status:403})});
 await assert.rejects(unavailable.headObject({storageKey:'key-os/private/attachments/'+attachmentId+'/blob'}),e=>e.status===503);
});
