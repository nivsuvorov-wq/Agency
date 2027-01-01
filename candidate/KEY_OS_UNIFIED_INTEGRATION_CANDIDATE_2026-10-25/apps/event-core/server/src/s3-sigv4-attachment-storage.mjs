import { createHash, createHmac } from 'node:crypto';
import { Readable } from 'node:stream';

const PREFIX='key-os/private/attachments/';
const MAX_BYTES=50*1024*1024;
const MAX_TTL=300;
const hash=value=>createHash('sha256').update(value).digest('hex');
const hmac=(key,value)=>createHmac('sha256',key).update(value).digest();
const encode=value=>encodeURIComponent(value).replace(/[!'()*]/g,ch=>'%'+ch.charCodeAt(0).toString(16).toUpperCase());
const canonicalQuery=params=>[...params.entries()].map(([k,v])=>[encode(k),encode(v)]).sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1])).map(([k,v])=>k+'='+v).join('&');
const cleanHeader=value=>String(value).trim().replace(/\s+/g,' ');

function safeKey(id,suffix='blob'){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||''))throw new TypeError('invalid_attachment_id');
 if(!['blob','quarantine'].includes(suffix))throw new TypeError('invalid_storage_object_suffix');
 return PREFIX+id+'/'+suffix;
}
function assertKey(key){
 if(typeof key!=='string'||!/^key-os\/private\/attachments\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/(?:blob|quarantine)$/i.test(key))throw new TypeError('invalid_storage_key');
 return key;
}
function encodePath(path){return path.split('/').map(encode).join('/');}
function signingKey(secret,date,region){
 const dateKey=hmac('AWS4'+secret,date);
 const regionKey=hmac(dateKey,region);
 const serviceKey=hmac(regionKey,'s3');
 return hmac(serviceKey,'aws4_request');
}
function responseError(){return Object.assign(new Error('attachment_storage_request_failed'),{status:503});}

export function createSigV4AttachmentStorage({
 endpoint,bucket,region,accessKeyId,secretAccessKey,sessionToken=null,
 forcePathStyle=true,fetchImpl=globalThis.fetch,now=()=>Date.now(),enabled=true
}={}){
 if(enabled!==true)return Object.freeze({
  enabled:false,
  createUploadUrl:async()=>{throw new Error('attachment_storage_disabled');},
  createDownloadUrl:async()=>{throw new Error('attachment_storage_disabled');},
  headObject:async()=>{throw new Error('attachment_storage_disabled');},
  readObject:async()=>{throw new Error('attachment_storage_disabled');},
  promoteObject:async()=>{throw new Error('attachment_storage_disabled');},
  deleteObject:async()=>{throw new Error('attachment_storage_disabled');}
 });
 if(typeof bucket!=='string'||!bucket.trim()||typeof region!=='string'||!region.trim()||
    typeof accessKeyId!=='string'||!accessKeyId.trim()||typeof secretAccessKey!=='string'||!secretAccessKey||
    typeof fetchImpl!=='function')throw new TypeError('s3_sigv4_configuration_required');
 const endpointUrl=new URL(endpoint||('https://s3.'+region+'.amazonaws.com'));
 if(!['https:','http:'].includes(endpointUrl.protocol)||endpointUrl.username||endpointUrl.password||endpointUrl.search||endpointUrl.hash)throw new TypeError('invalid_attachment_s3_endpoint');
 const bucketName=bucket.trim(),regionName=region.trim(),keyId=accessKeyId.trim();
 const basePath=endpointUrl.pathname.replace(/\/$/,'');
 function urlForKey(key){
  assertKey(key);
  const u=new URL(endpointUrl.toString());
  if(forcePathStyle){u.pathname=basePath+'/'+encode(bucketName)+'/'+encodePath(key);}
  else {u.hostname=bucketName+'.'+u.hostname;u.pathname=basePath+'/'+encodePath(key);}
  u.search='';
  return u;
 }
 function timestamp(){
  const d=new Date(now());
  const iso=d.toISOString().replace(/[:-]|\.\d{3}/g,'');
  return {amz:iso,date:iso.slice(0,8)};
 }
 function signature(method,url,extraHeaders={},payloadHash='UNSIGNED-PAYLOAD'){
  const {amz,date}=timestamp(),scope=date+'/'+regionName+'/s3/aws4_request';
  const headers={host:url.host,'x-amz-content-sha256':payloadHash,'x-amz-date':amz,...extraHeaders};
  if(sessionToken)headers['x-amz-security-token']=sessionToken;
  const names=Object.keys(headers).map(x=>x.toLowerCase()).sort();
  const canonicalHeaders=names.map(name=>name+':'+cleanHeader(headers[name]??headers[Object.keys(headers).find(k=>k.toLowerCase()===name)])+'\n').join('');
  const signedHeaders=names.join(';');
  const canonicalRequest=[method,url.pathname,canonicalQuery(url.searchParams),canonicalHeaders,signedHeaders,payloadHash].join('\n');
  const stringToSign=['AWS4-HMAC-SHA256',amz,scope,hash(canonicalRequest)].join('\n');
  const sig=createHmac('sha256',signingKey(secretAccessKey,date,regionName)).update(stringToSign).digest('hex');
  return {headers:{...extraHeaders,'x-amz-content-sha256':payloadHash,'x-amz-date':amz,...(sessionToken?{'x-amz-security-token':sessionToken}:{}),Authorization:'AWS4-HMAC-SHA256 Credential='+keyId+'/'+scope+', SignedHeaders='+signedHeaders+', Signature='+sig},sig,amz,date,scope,signedHeaders};
 }
 function presign(method,url,expiresIn,extraHeaders={}){
  if(!Number.isInteger(expiresIn)||expiresIn<30||expiresIn>MAX_TTL)throw new TypeError('invalid_signed_url_ttl');
  const {amz,date}=timestamp(),scope=date+'/'+regionName+'/s3/aws4_request';
  url.searchParams.set('X-Amz-Algorithm','AWS4-HMAC-SHA256');
  url.searchParams.set('X-Amz-Credential',keyId+'/'+scope);
  url.searchParams.set('X-Amz-Date',amz);
  url.searchParams.set('X-Amz-Expires',String(expiresIn));
  const names=['host',...Object.keys(extraHeaders).map(x=>x.toLowerCase())].sort();
  const headers={host:url.host,...extraHeaders};
  const signedHeaders=[...new Set(names)].join(';');
  url.searchParams.set('X-Amz-SignedHeaders',signedHeaders);
  if(sessionToken)url.searchParams.set('X-Amz-Security-Token',sessionToken);
  const canonicalHeaders=[...new Set(names)].map(name=>name+':'+cleanHeader(headers[name]??headers[Object.keys(headers).find(k=>k.toLowerCase()===name)])+'\n').join('');
  const canonicalRequest=[method,url.pathname,canonicalQuery(url.searchParams),canonicalHeaders,signedHeaders,'UNSIGNED-PAYLOAD'].join('\n');
  const stringToSign=['AWS4-HMAC-SHA256',amz,scope,hash(canonicalRequest)].join('\n');
  const sig=createHmac('sha256',signingKey(secretAccessKey,date,regionName)).update(stringToSign).digest('hex');
  url.searchParams.set('X-Amz-Signature',sig);
  return url.toString();
 }
 async function request(method,key,{headers={},body,stream=false}={}){
  const url=urlForKey(key);
  const payloadHash=body==null?hash(''):hash(body);
  const signed=signature(method,url,headers,payloadHash);
  let response;
  try{response=await fetchImpl(url,{method,headers:signed.headers,...(body==null?{}:{body})});}
  catch{throw responseError();}
  if(!response.ok)throw responseError();
  if(stream){
   if(!response.body)throw responseError();
   return {body:Readable.fromWeb(response.body),contentLength:Number(response.headers.get('content-length')),eTag:response.headers.get('etag')};
  }
  return response;
 }
 return Object.freeze({
  enabled:true,
  async createUploadUrl({attachmentId,contentType,contentLength,expiresIn=120}={}){
   if(typeof contentType!=='string'||!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(contentType))throw new TypeError('invalid_content_type');
   if(!Number.isSafeInteger(contentLength)||contentLength<1||contentLength>MAX_BYTES)throw new TypeError('invalid_content_length');
   const url=urlForKey(safeKey(attachmentId,'quarantine'));
   const signedHeaders={'content-type':contentType,'content-length':String(contentLength)};
   return Object.freeze({url:presign('PUT',url,expiresIn,signedHeaders),storageKey:safeKey(attachmentId,'quarantine'),expiresIn,headers:{'content-type':contentType}});
  },
  async createDownloadUrl({attachmentId,expiresIn=120}={}){
   const url=urlForKey(safeKey(attachmentId,'blob'));
   return Object.freeze({url:presign('GET',url,expiresIn),expiresIn});
  },
  async headObject({storageKey}={}){
   const response=await request('HEAD',assertKey(storageKey));
   return {ContentLength:Number(response.headers.get('content-length')),ETag:response.headers.get('etag')};
  },
  async readObject({storageKey}={}){
   const key=assertKey(storageKey);
   if(!key.endsWith('/quarantine'))throw new TypeError('attachment_scan_source_must_be_quarantined');
   return request('GET',key,{stream:true});
  },
  async promoteObject({sourceKey,destinationKey,sourceETag}={}){
   const source=assertKey(sourceKey),destination=assertKey(destinationKey);
   if(!source.endsWith('/quarantine')||!destination.endsWith('/blob')||source.slice(0,-11)!==destination.slice(0,-5))throw new TypeError('invalid_attachment_promotion');
   if(typeof sourceETag!=='string'||!sourceETag.trim()||/[\r\n]/.test(sourceETag))throw new TypeError('attachment_source_etag_required');
   const copySource='/'+encode(bucketName)+'/'+encodePath(source);
   await request('PUT',destination,{headers:{'x-amz-copy-source':copySource,'x-amz-copy-source-if-match':sourceETag}});
   return {ok:true};
  },
  async deleteObject({storageKey}={}){
   await request('DELETE',assertKey(storageKey));
   return {ok:true};
  }
 });
}
