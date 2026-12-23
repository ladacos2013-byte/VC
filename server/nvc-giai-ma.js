#!/usr/bin/env node
// NVC – mã hoá / giải mã file sao lưu tải về (AES-256-GCM, khoá dẫn từ mật khẩu bằng scrypt).
// Định dạng: "NVCENC1\n" (8 byte) + salt 16 + iv 12 + dữ liệu mã hoá + tag 16.
// Giải mã: node nvc-giai-ma.js <file.nvc> <file-ra.db>   (hỏi mật khẩu, hoặc đọc biến NVC_PW)
// Mã hoá: NVC_PW=... node nvc-giai-ma.js --ma-hoa <file.db> <file-ra.nvc>
'use strict';
const crypto=require('crypto'),fs=require('fs');
const MAGIC=Buffer.from('NVCENC1\n'),N={N:16384,r:8,p:1};
const key=(pw,salt)=>crypto.scryptSync(String(pw).normalize('NFC'),salt,32,N);
// Trả về luồng biến đổi: ghi dữ liệu gốc vào, đọc ra file đã mã hoá
function encStream(pw){const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(pw,salt),iv);
  const {Transform}=require('stream');let head=false;
  return new Transform({transform(ch,e,cb){if(!head){this.push(Buffer.concat([MAGIC,salt,iv]));head=true}cb(null,c.update(ch))},
    flush(cb){if(!head)this.push(Buffer.concat([MAGIC,salt,iv]));this.push(c.final());this.push(c.getAuthTag());cb()}})}
function isEnc(file){try{const fd=fs.openSync(file,'r'),b=Buffer.alloc(8);fs.readSync(fd,b,0,8,0);fs.closeSync(fd);return b.equals(MAGIC)}catch(e){return false}}
// Giải mã theo luồng (file lớn không cần đọc hết vào bộ nhớ). Sai mật khẩu hoặc file hỏng: báo lỗi, xoá file ra.
function decFile(inF,outF,pw){return new Promise((ok,no)=>{const st=fs.statSync(inF),H=8+16+12,T=16;if(st.size<H+T)return no(new Error('File quá ngắn'));
  const fd=fs.openSync(inF,'r'),h=Buffer.alloc(H),tag=Buffer.alloc(T);fs.readSync(fd,h,0,H,0);fs.readSync(fd,tag,0,T,st.size-T);fs.closeSync(fd);
  if(!h.subarray(0,8).equals(MAGIC))return no(new Error('Không phải file sao lưu mã hoá của NVC'));
  const d=crypto.createDecipheriv('aes-256-gcm',key(pw,h.subarray(8,24)),h.subarray(24,36));d.setAuthTag(tag);
  const out=fs.createWriteStream(outF),src=fs.createReadStream(inF,{start:H,end:st.size-T-1});
  out.on('error',()=>{});let done=false;const bad=e=>{if(done)return;done=true;src.destroy();out.once('close',()=>{try{fs.unlinkSync(outF)}catch(x){}no(e)});out.destroy()};
  src.on('error',bad);src.on('data',c=>out.write(d.update(c)));src.on('end',()=>{let f;try{f=d.final()}catch(e){return bad(new Error('Sai mật khẩu hoặc file đã hỏng'))}out.end(f,()=>ok(outF))})})}
module.exports={encStream,decFile,isEnc,MAGIC};
// Mã hoá (cho nvc-offsite.sh): NVC_PW=... node nvc-giai-ma.js --ma-hoa <file.db> <file-ra.nvc>
if(require.main===module&&process.argv[2]==='--ma-hoa'){const [,,,inF,outF]=process.argv,pw=process.env.NVC_PW||'';
  if(!inF||!outF||pw.length<8){console.error('Cách dùng: NVC_PW=<mật khẩu từ 8 ký tự> node nvc-giai-ma.js --ma-hoa <file.db> <file-ra.nvc>');process.exit(1)}
  const {pipeline}=require('stream');pipeline(fs.createReadStream(inF),encStream(pw),fs.createWriteStream(outF,{mode:0o600}),e=>{if(e){console.error('❌ '+e.message);try{fs.unlinkSync(outF)}catch(x){}process.exit(2)}})}
else if(require.main===module){const [inF,outF]=process.argv.slice(2);
  if(!inF||!outF){console.log('Cách dùng: node nvc-giai-ma.js <file sao lưu .nvc> <file ra .db>');process.exit(1)}
  const go=pw=>decFile(inF,outF,pw).then(f=>{console.log('Đã giải mã: '+f)},e=>{console.error('❌ '+e.message);process.exit(2)});
  if(process.env.NVC_PW)go(process.env.NVC_PW);
  else{process.stdout.write('Mật khẩu file sao lưu: ');const si=process.stdin;let pw='';if(si.isTTY)si.setRawMode(true);si.resume();si.setEncoding('utf8');
    si.on('data',ch=>{for(const c of ch){if(c==='\r'||c==='\n'){if(si.isTTY)si.setRawMode(false);si.pause();process.stdout.write('\n');return go(pw)}if(c==='\u0003')process.exit(130);if(c==='\u007f'){pw=pw.slice(0,-1);continue}pw+=c}})}}
