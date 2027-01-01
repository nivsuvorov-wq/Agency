import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { createSigV4AttachmentStorage } from '../src/s3-sigv4-attachment-storage.mjs';
import { createClamAvScanner } from '../src/clamav-scanner.mjs';

const endpoint=process.env.KEY_ATTACHMENT_S3_ENDPOINT||'http://127.0.0.1:8333';
const bucket=process.env.KEY_ATTACHMENT_S3_BUCKET||'key-os-acceptance';
const region=process.env.KEY_ATTACHMENT_S3_REGION||'us-east-1';
const accessKeyId=process.env.KEY_ATTACHMENT_S3_ACCESS_KEY_ID;
const secretAccessKey=process.env.KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY;
const clamavHost=process.env.KEY_ATTACHMENT_CLAMAV_HOST||'127.0.0.1';
const clamavPort=Number(process.env.KEY_ATTACHMENT_CLAMAV_PORT||3310);
const storage=createSigV4AttachmentStorage({endpoint,bucket,region,accessKeyId,secretAccessKey});
const scanner=createClamAvScanner({host:clamavHost,port:clamavPort,timeoutMs:120000});
const attachmentId='a8b0d1e2-1234-4234-9234-123456789abc';
const infectedId='b8b0d1e2-1234-4234-9234-123456789abc';
const eicar='X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

function sha(value){return createHash('sha256').update(value).digest('hex');}
function hmac(key,value){return createHmac('sha256',key).update(value).digest();}
function signingKey(secret,date,region){
 const dateKey=hmac('AWS4'+secret,date),regionKey=hmac(dateKey,region),serviceKey=hmac(regionKey,'s3');
 return hmac(serviceKey,'aws4_request');
}
async function createBucket(){
 const url=new URL('/'+bucket,endpoint),now=new Date(),amz=now.toISOString().replace(/[:-]|\.\d{3}/g,''),date=amz.slice(0,8);
 const payloadHash=sha(Buffer.alloc(0)),scope=date+'/'+region+'/s3/aws4_request';
 const canonicalHeaders='host:'+url.host+'\n'+'x-amz-content-sha256:'+payloadHash+'\n'+'x-amz-date:'+amz+'\n';
 const signedHeaders='host;x-amz-content-sha256;x-amz-date';
 const canonicalRequest=['PUT',url.pathname,'',canonicalHeaders,signedHeaders,payloadHash].join('\n');
 const stringToSign=['AWS4-HMAC-SHA256',amz,scope,sha(canonicalRequest)].join('\n');
 const signature=createHmac('sha256',signingKey(secretAccessKey,date,region)).update(stringToSign).digest('hex');
 const response=await fetch(url,{method:'PUT',headers:{
  'x-amz-content-sha256':payloadHash,'x-amz-date':amz,
  Authorization:'AWS4-HMAC-SHA256 Credential='+accessKeyId+'/'+scope+', SignedHeaders='+signedHeaders+', Signature='+signature
 }});
 assert.ok(response.ok||response.status===409,'SeaweedFS bucket setup failed: '+response.status+' '+(await response.text()).slice(0,300));
}
async function upload(id,bytes){
 const intent=await storage.createUploadUrl({attachmentId:id,contentType:'application/octet-stream',contentLength:bytes.length});
 const response=await fetch(intent.url,{method:'PUT',headers:intent.headers,body:bytes});
 assert.equal(response.status,200,'S3 presigned upload failed: '+response.status+' '+(await response.text()).slice(0,300));
 return intent.storageKey;
}

test('SeaweedFS S3 and real ClamAV complete private attachment object lifecycle',async()=>{
 await createBucket();
 const clean=Buffer.from('%PDF-1.7 synthetic commission evidence\n');
 const quarantineKey=await upload(attachmentId,clean);
 const head=await storage.headObject({storageKey:quarantineKey});
 assert.equal(head.ContentLength,clean.length);
 assert.ok(head.ETag);
 const source=await storage.readObject({storageKey:quarantineKey});
 const verdict=await scanner.scanStream(source.body);
 assert.equal(verdict.result,'clean');
 assert.equal(verdict.sha256Hex,sha(clean));
 assert.equal(verdict.byteSize,clean.length);
 const blobKey=quarantineKey.replace('/quarantine','/blob');
 await storage.promoteObject({sourceKey:quarantineKey,destinationKey:blobKey,sourceETag:head.ETag});
 const anonymous=await fetch(new URL('/'+bucket+'/'+blobKey,endpoint));
 assert.ok(anonymous.status===403||anonymous.status===404,
  'promoted evidence must not be readable without a signed URL; received '+anonymous.status);
 const download=await storage.createDownloadUrl({attachmentId});
 const downloaded=await fetch(download.url);
 assert.equal(downloaded.status,200);
 assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),clean);

 const infected=Buffer.from(eicar);
 const infectedKey=await upload(infectedId,infected);
 const infectedObject=await storage.readObject({storageKey:infectedKey});
 const infectedVerdict=await scanner.scanStream(infectedObject.body);
 assert.equal(infectedVerdict.result,'infected');
 assert.equal(infectedVerdict.sha256Hex,sha(infected));
 await storage.deleteObject({storageKey:infectedKey});
 await storage.deleteObject({storageKey:quarantineKey});
 await storage.deleteObject({storageKey:quarantineKey.replace('/quarantine','/blob')});
});
