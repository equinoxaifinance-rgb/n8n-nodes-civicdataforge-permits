const cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const archive='n8n-nodes-civicdataforge-rental-permits-1.0.1.tgz';
const hashes={
  "package/LICENSE": "bbca9112397664dbdc15decadeae7b47a634c369934f4d505797055ce21e094e",
  "package/dist/credentials/CdfReportApi.credentials.js": "fbf331bc683186590a230d75a177dc70dc284fda4513703e73fe1587e493f828",
  "package/dist/nodes/RentalPermits/RentalPermits.node.js": "b8071adbf3cc51bff8f24f74f3faf193b0f03e12f9b0f17d7a5a6664d7860e41",
  "package/package.json": "8785f765d9fa6afc489d06bedcffbdaca6c18c3990dc8205df34c7ef68d2eae1",
  "package/README.md": "3058fdba4d3d387c49a072f54cdc3e62248655600471fd1a28a16f5887d451cc",
  "package/dist/credentials/cdf.svg": "4a956eda21d0f1bf20460017a7f576659dafe5a7d1218e52582f8dcd83686c8b",
  "package/dist/nodes/RentalPermits/cdf.svg": "4a956eda21d0f1bf20460017a7f576659dafe5a7d1218e52582f8dcd83686c8b",
  "package/dist/credentials/CdfReportApi.credentials.d.ts": "9013531d0efaa00167159da98e0fb9a6fd892fc344b24ed3c29232a3a247b100",
  "package/dist/nodes/RentalPermits/RentalPermits.node.d.ts": "d61a6e43e43384e537e52b479a3fa9df69702a98f85f4d1209d85fc99afa3501"
};
const names=cp.execFileSync('tar',['-tf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
assert.deepEqual(names.sort(),Object.keys(hashes).sort());
for(const file of names){
 const text=cp.execFileSync('tar',['-xOf',archive,file],{encoding:'utf8'}).replaceAll('\r\n','\n');
 assert.equal(crypto.createHash('sha256').update(text).digest('hex'),hashes[file],file);
 assert.doesNotMatch(text,/PRIVATE KEY-----|cs_(test|live)_|apify_api_|ghp_|sk_live_|node:fs|process\.env|[A-Z]:\\Users\\/);
}
console.log('All nine connector files match reviewed content.');
